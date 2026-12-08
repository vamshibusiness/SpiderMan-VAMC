// Poster layer: draws the ORIGINAL poster pixels through a tiny WebGL shader that adds
//  - localized breathing / shoulder / head micro-movement (a soft warp, <= ~2 px, masked
//    to the character so the MARVEL lettering and background stay put)
//  - real eyelid blinks that sweep over the poster's own eye-lens pixels
//  - a very subtle red glow with occasional flickers and a twinkle on the head highlight
// The image is never stretched: it is "cover"-fitted (uniform scale, centered crop).
//
// All landmark coordinates are normalised poster UVs (origin top-left), measured from
// assets/@vamshi_krishna_v7.png.

const IMG_W = 2048, IMG_H = 1146;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){ vUv = vec2(aPos.x*.5+.5, .5-aPos.y*.5); gl_Position = vec4(aPos,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uScale, uOff;       // cover mapping screen uv -> poster uv
uniform vec2 uPx;                // 1 poster pixel in uv units
uniform float uBreath, uShL, uShR, uSway, uHead;
uniform vec2 uBlink;             // left / right eye closure 0..1
uniform float uGlow, uGlint;

float ell(vec2 p, vec2 c, vec2 r){ return 1.0 - smoothstep(0.55, 1.0, length((p-c)/r)); }

vec3 fabric(vec2 q, vec2 off){
  // Average a few taps of real suit fabric near the eye -> eyelid colour that matches the poster.
  vec3 s = vec3(0.);
  s += texture2D(uTex, q+off+vec2( 3.,0.)*uPx).rgb; s += texture2D(uTex, q+off+vec2(-3.,0.)*uPx).rgb;
  s += texture2D(uTex, q+off+vec2(0., 3.)*uPx).rgb; s += texture2D(uTex, q+off+vec2(0.,-3.)*uPx).rgb;
  return s*.25;
}

// One eye. The lens is found from the poster's own pixels (pale, low-saturation) and limited to
// a fitted ellipse so the thin specular streaks on the black rim are never touched. The lid is a
// curved edge sweeping down over the lens, filled with real suit fabric sampled next to the eye.
vec3 eye(vec3 col, vec2 q, vec2 c, vec2 dirMaj, vec2 ab, float top, float bot, float b, vec2 fabOff){
  if (b <= 0.001) return col;
  vec2 d = (q - c) * vec2(IMG_WF, IMG_HF);
  float xm = dot(d, dirMaj), ym = dot(d, vec2(-dirMaj.y, dirMaj.x));
  float e = (xm*xm)/(ab.x*ab.x) + (ym*ym)/(ab.y*ab.y);
  float inside = 1.0 - smoothstep(0.85, 1.0, e);
  if (inside <= 0.0) return col;
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
  float lens = smoothstep(0.45, 0.62, mn / max(mx, 0.001)) * smoothstep(0.14, 0.24, mx) * inside;
  float h = bot - top;
  float u = clamp(xm / ab.x * .5 + .5, 0., 1.);
  float edge = top - 0.002 + (h + 0.006) * b + 0.006 * sin(u*3.14159) * b * (1.-b) * 4.;
  float cover = 1.0 - smoothstep(edge - 0.0008, edge + 0.0008, q.y);
  vec3 lid = fabric(q, fabOff) * 0.88;
  float under = smoothstep(edge - 0.010, edge, q.y) * 0.30;          // soft shadow where the lid thickens
  lid *= 1.0 - under;
  float rimDark = (1.0 - smoothstep(0.0, 0.0020, abs(q.y - edge))) * 0.30 * lens;
  return mix(col, lid, lens * cover) * (1.0 - rimDark);
}

void main(){
  vec2 p = uOff + vUv*uScale;                          // poster uv

  // ---- breathing / shoulders / head (inverse warp, in poster pixels) ----
  vec2 chest = vec2(.515,.66);
  float wT = ell(p, vec2(.52,.64), vec2(.19,.40));
  float wH = ell(p, vec2(.505,.17), vec2(.085,.15));
  float wL = ell(p, vec2(.405,.47), vec2(.075,.09));
  float wR = ell(p, vec2(.655,.45), vec2(.075,.09));
  vec2 d = vec2(0.);
  d += (p-chest) * vec2(1.,1.) * (uBreath*0.0034) * wT * vec2(IMG_WF, IMG_HF);   // chest expands (px)
  d.y += -uBreath*1.5 * wT;                                                       // chest rises
  d.y += -uShL*1.7*wL - uShR*1.7*wR;                                              // shoulders
  d.x +=  uSway*1.1*wT;                                                           // slow body sway
  d += vec2(uHead*0.8, -uBreath*0.7) * wH;                                        // head micro-motion
  vec2 q = p - d*uPx;

  vec3 col = texture2D(uTex, q).rgb;

  // ---- eyes ----
  col = eye(col, q, vec2(.4801,.1737), vec2(.953,.300),  vec2(33.5,19.5), .1565, .1905, uBlink.x, vec2(.003,.060));
  col = eye(col, q, vec2(.5404,.1770), vec2(.720,-.694), vec2(31.0,24.5), .1560, .1985, uBlink.y, vec2(.003,.056));

  // ---- lighting: screen-blend a faint red bloom around the figure + highlight twinkle ----
  float r = length((p - vec2(.50,.36)) * vec2(1.35, 1.0));
  vec3 glow = vec3(1.0,.10,.06) * uGlow * exp(-r*r*5.0);
  col = 1.0 - (1.0-col)*(1.0-glow);
  float gd = length((p - vec2(.553,.098)) * vec2(1.7,1.));
  col += vec3(1.,.82,.78) * uGlint * exp(-gd*gd*900.0);

  gl_FragColor = vec4(col, 1.0);
}`.replace(/IMG_WF/g, IMG_W.toFixed(1)).replace(/IMG_HF/g, IMG_H.toFixed(1));

function makeBlinker() {
  // Returns a function(now) -> [left, right] closure amounts with random timing and the
  // occasional double blink. Right eye lags 8 ms so they are not perfectly mechanical.
  const CLOSE = 0.075, HOLD = 0.045, OPEN = 0.13;
  let events = [];                                    // start times of individual blinks
  let nextAt = 1.5 + Math.random() * 2;
  const shape = (t) => {                              // t since blink start
    if (t < 0 || t > CLOSE + HOLD + OPEN) return 0;
    if (t < CLOSE) { const x = t / CLOSE; return x * x * (3 - 2 * x); }
    if (t < CLOSE + HOLD) return 1;
    const x = (t - CLOSE - HOLD) / OPEN; return 1 - x * x * (3 - 2 * x);
  };
  const run = (now) => {
    if (now >= nextAt) {
      events.push(nextAt);
      if (Math.random() < 0.2) events.push(nextAt + 0.28 + Math.random() * 0.08);   // double blink
      nextAt += 2.2 + Math.random() * 4.8;
    }
    events = events.filter(s => now - s < 1);
    let l = 0, r = 0;
    for (const s of events) { l = Math.max(l, shape(now - s)); r = Math.max(r, shape(now - s - 0.008)); }
    return [l, r];
  };
  run.trigger = (now, double) => { events.push(now); if (double) events.push(now + 0.3); };
  return run;
}

function makeFlicker() {
  // Occasional soft light pulses (single or double) on top of a slow base breathing glow.
  let pulses = [], next = 4 + Math.random() * 6;
  return (now) => {
    if (now >= next) {
      const a = 0.05 + Math.random() * 0.06, w = 0.35 + Math.random() * 0.5;
      pulses.push({ t: now, a, w });
      if (Math.random() < 0.45) pulses.push({ t: now + w * 0.9, a: a * 0.7, w: w * 0.8 });
      next = now + 7 + Math.random() * 14;
    }
    pulses = pulses.filter(p => now - p.t < p.w * 4);
    let f = 0;
    for (const p of pulses) { const x = (now - p.t) / p.w - 1; if (x > -1) f += p.a * Math.exp(-x * x * 2.2) * (now >= p.t ? 1 : 0); }
    return f;
  };
}

export class PosterFX {
  /** @returns {PosterFX} or throws if WebGL/texture upload is unavailable */
  constructor(canvas, dataUri, maxDpr) {
    this.canvas = canvas; this.maxDpr = maxDpr;
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });

    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    this.vs = sh(gl.VERTEX_SHADER, VERT); this.fs = sh(gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(prog, this.vs); gl.attachShader(prog, this.fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog); this.prog = prog;

    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.u = {};
    for (const n of ['uTex', 'uScale', 'uOff', 'uPx', 'uBreath', 'uShL', 'uShR', 'uSway', 'uHead', 'uBlink', 'uGlow', 'uGlint'])
      this.u[n] = gl.getUniformLocation(prog, n);

    this.tex = gl.createTexture();
    this.ready = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          gl.bindTexture(gl.TEXTURE_2D, this.tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.uniform1i(this.u.uTex, 0);
          gl.uniform2f(this.u.uPx, 1 / img.naturalWidth, 1 / img.naturalHeight);
          resolve();
        } catch (e) { reject(e); }
      };
      img.onerror = () => reject(new Error('poster failed to load'));
      img.src = dataUri;
    });

    this.blinker = makeBlinker();
    this.flicker = makeFlicker();
    this.t = 0;
    this.breathPhase = Math.random() * 6.28;
    this.glintT = 3 + Math.random() * 5;
    this.glint = 0;
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    const A = w / h, I = IMG_W / IMG_H;
    this.scale = A > I ? [1, I / A] : [A / I, 1];                    // cover: uniform scale, no stretching
    this.off = [(1 - this.scale[0]) / 2, (1 - this.scale[1]) / 2];
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  render(dt) {
    if (this.lost) return;
    const gl = this.gl, u = this.u;
    this.t += dt;
    const t = this.t;
    this.breathPhase += dt * (Math.PI * 2 / 4.9);
    const bp = this.breathPhase;
    const breath = Math.sin(bp) + 0.22 * Math.sin(2 * bp + 0.6);            // slightly asymmetric inhale/exhale
    const [bl, br] = this.blinker(t);

    // Twinkle of the head highlight, now and then.
    this.glintT -= dt;
    if (this.glintT <= 0) { this.glint = 1; this.glintT = 4 + Math.random() * 7; }
    this.glint *= Math.exp(-dt * 2.2);

    const glow = 0.07 + 0.03 * Math.sin(t * 0.7) + this.flicker(t);

    gl.uniform2f(u.uScale, this.scale[0], this.scale[1]);
    gl.uniform2f(u.uOff, this.off[0], this.off[1]);
    gl.uniform1f(u.uBreath, breath * 0.8);
    gl.uniform1f(u.uShL, Math.sin(bp + 0.35) * 0.8 + 0.2 * Math.sin(t * 0.31));
    gl.uniform1f(u.uShR, Math.sin(bp - 0.25) * 0.8 + 0.2 * Math.sin(t * 0.27 + 1.3));
    gl.uniform1f(u.uSway, Math.sin(t * 0.52) * 0.9);
    gl.uniform1f(u.uHead, Math.sin(t * 0.43 + 0.8));
    gl.uniform2f(u.uBlink, bl, br);
    gl.uniform1f(u.uGlow, glow);
    gl.uniform1f(u.uGlint, this.glint * 0.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.tex); gl.deleteBuffer(this.buf);
    gl.deleteProgram(this.prog); gl.deleteShader(this.vs); gl.deleteShader(this.fs);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

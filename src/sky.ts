/**
 * The WebGL sky: background gradient + nebula + dawn, twinkling stars, the
 * 25 hero stars and their constellation lines, the stardust that forms the
 * words, and a small particle system for sparkles and fireworks.
 *
 * Everything is positioned in screen pixels (origin top-left, y down) so it
 * lines up exactly with the DOM. Shaders convert to clip space themselves.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Camera,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';
import { N, heartPoints, mulberry32, scatterPoints, type Pt } from './shapes';

export type RGB = [number, number, number];

export const GOLD: RGB = [1, 0.84, 0.56];
export const ROSE: RGB = [1, 0.58, 0.72];
export const LILAC: RGB = [0.78, 0.68, 1];
export const ICE: RGB = [0.72, 0.86, 1];
export const WARM: RGB = [1, 0.72, 0.4];

export interface HeroStar {
  lit: number; // 0 = faint dot, 1 = glowing
  flare: number; // 0..1 momentary burst
  tint: number; // 0 = gold, 1 = rose (opened)
  alpha: number;
  scale: number;
  fall: number; // 0..1 progress from the sky down to its candle
  x: number; // current screen position, updated every frame
  y: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  c: RGB;
  drag: number;
  grav: number;
}

interface Mover {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  c: RGB;
  size: number;
  bend: number;
  acc: number;
}

const MAX_SPARKS = 2400;

const COMMON = /* glsl */ `
  uniform vec2 uView;
  vec4 toClip(vec2 p) {
    return vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  }
`;

const BG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BG_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uAspect, uDawn, uGlow, uDim;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return s;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);

    // night
    vec3 col = mix(vec3(0.040, 0.028, 0.085), vec3(0.010, 0.014, 0.040), smoothstep(0.0, 1.0, uv.y));

    // slow drifting nebula
    float n = fbm(p * 1.5 + vec2(uTime * 0.010, 0.0));
    float n2 = fbm(p * 2.9 - vec2(0.0, uTime * 0.007) + n);
    vec3 neb = mix(vec3(0.30, 0.10, 0.36), vec3(0.06, 0.16, 0.42), n2);
    col += neb * pow(n, 2.4) * (0.35 + 0.75 * uGlow);
    col += vec3(0.55, 0.26, 0.24) * uGlow * 0.10 * exp(-dot(p, p) * 3.0);

    // dawn rises from the bottom edge
    vec3 dawn = mix(vec3(0.13, 0.14, 0.36), vec3(0.80, 0.36, 0.50), 1.0 - smoothstep(0.22, 0.85, uv.y));
    dawn = mix(dawn, vec3(1.00, 0.62, 0.36), 1.0 - smoothstep(0.0, 0.34, uv.y));
    float sun = exp(-length((uv - vec2(0.5, -0.06)) * vec2(uAspect, 1.0)) * 3.2);
    dawn += vec3(1.0, 0.70, 0.42) * sun * 0.42;
    float k = uDawn * (1.0 - smoothstep(0.0, 1.15, uv.y + (1.0 - uDawn) * 0.9));
    col = mix(col, dawn, k);

    col *= uDim;
    col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0; // dither, hides banding
    gl_FragColor = vec4(col, 1.0);
  }
`;

const STARS_VERT = /* glsl */ `
  ${COMMON}
  attribute float aSize;
  attribute float aPhase;
  uniform vec2 uPar;
  uniform float uTime, uDpr, uBright;
  varying float vA;
  varying float vPh;
  void main() {
    vec2 p = uView * 0.5 + position.xy * uView * 0.56 + uPar * (0.25 + position.z);
    gl_Position = toClip(p);
    float tw = 0.70 + 0.30 * sin(uTime * (0.5 + aPhase * 2.2) + aPhase * 50.0);
    vA = tw * uBright * (0.30 + 0.70 * position.z);
    vPh = aPhase;
    gl_PointSize = max(1.0, aSize * uDpr * (0.85 + 0.3 * tw));
  }
`;

const STARS_FRAG = /* glsl */ `
  precision mediump float;
  varying float vA;
  varying float vPh;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    vec3 col = mix(vec3(0.72, 0.80, 1.0), vec3(1.0, 0.90, 0.78), vPh);
    gl_FragColor = vec4(col, a * a * vA);
  }
`;

const DUST_VERT = /* glsl */ `
  ${COMMON}
  attribute vec2 aTarget;
  attribute vec4 aRand;
  uniform vec2 uPar;
  uniform float uTime, uDpr, uMorph, uAlpha, uTextScale;
  varying float vA;
  varying vec3 vC;
  void main() {
    vec2 home = uView * 0.5 + position.xy * uView * 0.60;
    home += vec2(sin(uTime * 0.11 + aRand.x * 6.283), cos(uTime * 0.09 + aRand.y * 6.283)) * 22.0 * (0.3 + aRand.z);
    home += uPar * (0.3 + position.z);

    // each mote leaves at its own moment, so the words assemble like a tide
    float t = clamp((uMorph - aRand.w * 0.55) / 0.45, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec2 tgt = aTarget + vec2(sin(uTime * 1.7 + aRand.x * 40.0), cos(uTime * 1.3 + aRand.y * 40.0)) * 0.8;
    vec2 dir = tgt - home;
    vec2 p = mix(home, tgt, e) + vec2(-dir.y, dir.x) * sin(e * 3.14159) * 0.25 * (aRand.z - 0.5);
    gl_Position = toClip(p);

    float tw = 0.7 + 0.3 * sin(uTime * (1.0 + aRand.x * 2.0) + aRand.y * 30.0);
    vA = uAlpha * tw * mix(0.06 + 0.22 * aRand.y * aRand.y, 0.50 + 0.50 * aRand.y, e);
    gl_PointSize = max(1.0, mix(1.0 + aRand.z * 2.2, (1.6 + aRand.x * 1.6) * uTextScale, e) * uDpr);
    vC = mix(vec3(1.0, 0.84, 0.60), vec3(1.0, 0.66, 0.78), aRand.x);
    vC = mix(vC, vec3(1.0, 0.97, 0.92), 0.35 + 0.4 * e * aRand.z);
  }
`;

const DUST_FRAG = /* glsl */ `
  precision mediump float;
  varying float vA;
  varying vec3 vC;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    gl_FragColor = vec4(vC, a * vA);
  }
`;

const HERO_VERT = /* glsl */ `
  ${COMMON}
  attribute vec2 aCenter;
  attribute vec2 aCorner;
  attribute vec4 aP;     // lit, flare, radius(px), alpha
  attribute vec2 aQ;     // tint, seed
  varying vec2 vUv;
  varying vec4 vP;
  varying vec2 vQ;
  void main() {
    vUv = aCorner;
    vP = aP;
    vQ = aQ;
    gl_Position = toClip(aCenter + aCorner * aP.z);
  }
`;

const HERO_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vP;
  varying vec2 vQ;
  void main() {
    float lit = vP.x, flare = vP.y;
    float r = length(vUv);
    float tw = 0.82 + 0.18 * sin(uTime * 2.3 + vQ.y * 17.0);
    float core = exp(-r * r * 90.0);
    float halo = exp(-r * 5.0) * mix(0.12, 0.42, lit);
    float thin = mix(40.0, 70.0, lit);
    float spikes = (exp(-abs(vUv.y) * thin) * exp(-abs(vUv.x) * 3.2)
                  + exp(-abs(vUv.x) * thin) * exp(-abs(vUv.y) * 3.2)) * 0.5 * lit * tw;
    float a = core * mix(0.6 * tw, 1.5, lit) + halo + spikes + flare * exp(-r * 3.0) * 0.8;
    a *= (1.0 - smoothstep(0.55, 1.0, r)) * vP.w;
    vec3 warm = mix(vec3(1.0, 0.88, 0.66), vec3(1.0, 0.62, 0.76), vQ.x);
    vec3 col = mix(vec3(0.74, 0.82, 1.0), warm, lit);
    col = mix(col, vec3(1.0), core * 0.8);
    gl_FragColor = vec4(col, a);
  }
`;

const LINE_VERT = /* glsl */ `
  ${COMMON}
  attribute vec2 aPos;
  attribute vec3 aL;     // along 0..1, across -1..1, drawn 0..1
  varying vec3 vL;
  void main() {
    vL = aL;
    gl_Position = toClip(aPos);
  }
`;

const LINE_FRAG = /* glsl */ `
  precision mediump float;
  uniform float uAlpha;
  varying vec3 vL;
  void main() {
    if (vL.z <= 0.001) discard;
    float edge = 1.0 - abs(vL.y);
    float head = 1.0 - smoothstep(vL.z - 0.08, vL.z, vL.x);
    gl_FragColor = vec4(1.0, 0.90, 0.74, edge * edge * head * uAlpha * 0.6);
  }
`;

const SPARK_VERT = /* glsl */ `
  ${COMMON}
  attribute float aSize;
  attribute vec4 aColor;
  uniform float uDpr;
  varying vec4 vC;
  void main() {
    vC = aColor;
    gl_Position = toClip(position.xy);
    gl_PointSize = max(1.0, aSize * uDpr);
  }
`;

const SPARK_FRAG = /* glsl */ `
  precision mediump float;
  varying vec4 vC;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), a * a * 0.6), min(1.0, a * sqrt(a) * vC.a * 1.25));
  }
`;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class Sky {
  w = 1;
  h = 1;
  dpr = 1;
  time = 0;

  /** Tween these with GSAP; they are pushed to the shaders every frame. */
  state = {
    mix: 0, // 0 = scattered, 1 = heart
    heartX: 0.5,
    heartY: 0.5,
    heartScale: 1,
    lineAlpha: 1,
    starBright: 0.25,
    dustAlpha: 0,
    morph: 0, // 0 = drifting dust, 1 = words
    dawn: 0,
    glow: 0,
    dim: 1,
  };

  stars: HeroStar[] = [];
  /** How much of each constellation line is drawn (line i joins star i to i+1). */
  lines: { p: number }[] = [];
  /** Where star i should land when it falls. Set by the cake scene. */
  candlePos: ((i: number) => Pt) | null = null;
  /** Called every frame after positions are updated. */
  onFrame: ((dt: number) => void) | null = null;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new Camera();
  private view = new Vector2(1, 1);
  private par = new Vector2(0, 0);
  private parTarget = new Vector2(0, 0);
  private shared: Record<string, { value: any }>;
  private bgMat: ShaderMaterial;
  private starsMat: ShaderMaterial;
  private dustMat: ShaderMaterial;
  private lineMat: ShaderMaterial;
  private dustGeo: BufferGeometry;
  private dustCount: number;
  private heroGeo: BufferGeometry;
  private lineGeo: BufferGeometry;
  private sparkGeo: BufferGeometry;
  private sparks: Spark[] = [];
  private movers: Mover[] = [];
  private heart = heartPoints();
  private scatter: Pt[] = [];
  private textCanvas = document.createElement('canvas');
  private lastText: { lines: string[]; scales: number[]; box: () => TextBox } | null = null;
  private last = performance.now();
  private running = true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x05060f, 1);

    this.shared = {
      uView: { value: this.view },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uPar: { value: this.par },
    };
    // (screen-space y is flipped on the way to clip space, which flips quad winding: draw both sides)
    const additive = { transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, side: DoubleSide };

    // background
    const bgGeo = new BufferGeometry();
    bgGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.bgMat = new ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: BG_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: this.shared.uTime,
        uAspect: { value: 1 },
        uDawn: { value: 0 },
        uGlow: { value: 0 },
        uDim: { value: 1 },
      },
    });
    this.add(new Mesh(bgGeo, this.bgMat), 0);

    // twinkling background stars
    const rnd = mulberry32(2501);
    const area = window.innerWidth * window.innerHeight;
    const nStars = Math.round(Math.min(2200, Math.max(600, area / 480)));
    const sPos = new Float32Array(nStars * 3);
    const sSize = new Float32Array(nStars);
    const sPhase = new Float32Array(nStars);
    for (let i = 0; i < nStars; i++) {
      sPos[i * 3] = rnd() * 2 - 1;
      sPos[i * 3 + 1] = rnd() * 2 - 1;
      sPos[i * 3 + 2] = rnd();
      const big = rnd();
      sSize[i] = 1.1 + rnd() * 1.4 + (big > 0.94 ? 1.8 : 0);
      sPhase[i] = rnd();
    }
    const starsGeo = new BufferGeometry();
    starsGeo.setAttribute('position', new BufferAttribute(sPos, 3));
    starsGeo.setAttribute('aSize', new BufferAttribute(sSize, 1));
    starsGeo.setAttribute('aPhase', new BufferAttribute(sPhase, 1));
    this.starsMat = new ShaderMaterial({
      vertexShader: STARS_VERT,
      fragmentShader: STARS_FRAG,
      ...additive,
      uniforms: { ...this.shared, uBright: { value: 0.25 } },
    });
    this.add(new Points(starsGeo, this.starsMat), 1);

    // stardust (becomes the words)
    this.dustCount = Math.round(Math.min(13000, Math.max(6000, area / 38)));
    const dPos = new Float32Array(this.dustCount * 3);
    const dRand = new Float32Array(this.dustCount * 4);
    for (let i = 0; i < this.dustCount; i++) {
      dPos[i * 3] = rnd() * 2 - 1;
      dPos[i * 3 + 1] = rnd() * 2 - 1;
      dPos[i * 3 + 2] = rnd();
      for (let k = 0; k < 4; k++) dRand[i * 4 + k] = rnd();
    }
    this.dustGeo = new BufferGeometry();
    this.dustGeo.setAttribute('position', new BufferAttribute(dPos, 3));
    this.dustGeo.setAttribute('aRand', new BufferAttribute(dRand, 4));
    this.dustGeo.setAttribute('aTarget', new BufferAttribute(new Float32Array(this.dustCount * 2), 2));
    this.dustMat = new ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      ...additive,
      uniforms: { ...this.shared, uMorph: { value: 0 }, uAlpha: { value: 0 }, uTextScale: { value: 1 } },
    });
    this.add(new Points(this.dustGeo, this.dustMat), 2);

    // constellation lines: one soft quad per segment
    this.lineGeo = this.quadGeometry(N);
    this.lineGeo.setAttribute('aPos', this.dynamic(N * 4 * 2, 2));
    this.lineGeo.setAttribute('aL', this.dynamic(N * 4 * 3, 3));
    this.lineMat = new ShaderMaterial({
      vertexShader: LINE_VERT,
      fragmentShader: LINE_FRAG,
      ...additive,
      uniforms: { ...this.shared, uAlpha: { value: 1 } },
    });
    this.add(new Mesh(this.lineGeo, this.lineMat), 3);

    // sparks
    this.sparkGeo = new BufferGeometry();
    this.sparkGeo.setAttribute('position', this.dynamic(MAX_SPARKS * 3, 3));
    this.sparkGeo.setAttribute('aSize', this.dynamic(MAX_SPARKS, 1));
    this.sparkGeo.setAttribute('aColor', this.dynamic(MAX_SPARKS * 4, 4));
    this.sparkGeo.setDrawRange(0, 0);
    this.add(
      new Points(this.sparkGeo, new ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, ...additive, uniforms: { ...this.shared } })),
      4,
    );

    // the 25 hero stars: one quad each, so they can be bigger than gl.POINTS allows
    this.heroGeo = this.quadGeometry(N);
    const corners = new Float32Array(N * 8);
    const q = new Float32Array(N * 8);
    for (let i = 0; i < N; i++) {
      corners.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8);
      const seed = rnd();
      for (let v = 0; v < 4; v++) q[i * 8 + v * 2 + 1] = seed;
    }
    this.heroGeo.setAttribute('aCorner', new BufferAttribute(corners, 2));
    this.heroGeo.setAttribute('aCenter', this.dynamic(N * 8, 2));
    this.heroGeo.setAttribute('aP', this.dynamic(N * 16, 4));
    const qAttr = new BufferAttribute(q, 2);
    qAttr.setUsage(DynamicDrawUsage);
    this.heroGeo.setAttribute('aQ', qAttr);
    this.add(
      new Mesh(this.heroGeo, new ShaderMaterial({ vertexShader: HERO_VERT, fragmentShader: HERO_FRAG, ...additive, uniforms: { ...this.shared } })),
      5,
    );

    for (let i = 0; i < N; i++) {
      this.stars.push({ lit: 0, flare: 0, tint: 0, alpha: 0, scale: 1, fall: 0, x: 0, y: 0 });
      this.lines.push({ p: 0 });
    }

    this.resize();
    this.scatter = scatterPoints((this.w * 0.8) / (this.h * 0.62));
    this.place();
  }

  private add(obj: Mesh | Points, order: number): void {
    obj.frustumCulled = false;
    obj.renderOrder = order;
    this.scene.add(obj);
  }

  private dynamic(length: number, itemSize: number): BufferAttribute {
    const attr = new BufferAttribute(new Float32Array(length), itemSize);
    attr.setUsage(DynamicDrawUsage);
    return attr;
  }

  private quadGeometry(count: number): BufferGeometry {
    const geo = new BufferGeometry();
    const index = new Uint16Array(count * 6);
    for (let i = 0; i < count; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    geo.setIndex(new BufferAttribute(index, 1));
    return geo;
  }

  resize(): void {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.view.set(this.w, this.h);
    this.shared.uDpr.value = this.dpr;
    this.bgMat.uniforms.uAspect.value = this.w / this.h;
    if (this.lastText) this.setText(this.lastText.lines, this.lastText.scales, this.lastText.box);
  }

  /** Half-width in px of the heart at scale 1. */
  get heartRadius(): number {
    return Math.min(this.w * 0.4, this.h * 0.27);
  }

  /** Moves the sky a little with the pointer or the phone's tilt (-1..1 each). */
  parallax(nx: number, ny: number): void {
    this.parTarget.set(-nx * 26, -ny * 26);
  }

  /** Computes where every hero star is right now. */
  private place(): void {
    const s = this.state;
    const R = this.heartRadius * s.heartScale;
    const cx = s.heartX * this.w;
    const cy = s.heartY * this.h;
    const left = this.w * 0.1;
    const top = this.h * 0.21;
    const sw = this.w * 0.8;
    const sh = this.h * 0.62;
    for (let i = 0; i < N; i++) {
      const star = this.stars[i];
      const sc = this.scatter[i] ?? { x: 0.5, y: 0.5 };
      const hp = this.heart[i];
      const bob = (1 - star.fall) * 1.6;
      let x = lerp(left + sc.x * sw, cx + hp.x * R, s.mix) + Math.sin(this.time * 0.6 + i * 1.7) * bob;
      let y = lerp(top + sc.y * sh, cy - hp.y * R, s.mix) + Math.cos(this.time * 0.5 + i * 2.3) * bob;
      if (star.fall > 0 && this.candlePos) {
        const c = this.candlePos(i);
        const e = star.fall;
        x = lerp(x, c.x, e * e * (3 - 2 * e));
        y = lerp(y, c.y, e * e); // accelerates, like something falling
      }
      star.x = x;
      star.y = y;
    }
  }

  /** Index of the hero star nearest to a point, or -1 if none within `radius`. */
  nearest(x: number, y: number, radius: number): number {
    let best = -1;
    let bestD = radius;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(this.stars[i].x - x, this.stars[i].y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /**
   * Lays out the words the stardust will form. `box` is a function so the
   * layout can be recomputed if she rotates her phone.
   */
  setText(lines: string[], scales: number[], box: () => TextBox): { top: number; bottom: number } {
    this.lastText = { lines, scales, box };
    const b = box();
    const W = Math.ceil(this.w);
    const H = Math.ceil(this.h);
    const c = this.textCanvas;
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    const family = '"Cormorant Garamond", Georgia, serif';
    const lineHeight = 0.9;

    let unitW = 0;
    let unitH = 0;
    g.font = `italic 700 100px ${family}`;
    lines.forEach((line, i) => {
      unitW = Math.max(unitW, (g.measureText(line).width / 100) * scales[i]);
      unitH += scales[i] * lineHeight;
    });
    const fs = Math.min(b.maxW / unitW, b.maxH / unitH);
    this.dustMat.uniforms.uTextScale.value = Math.max(1, Math.min(2.4, fs / 80));
    const top = b.cy - (unitH * fs) / 2;
    const bottom = b.cy + (unitH * fs) / 2;

    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let y = top;
    lines.forEach((line, i) => {
      const size = fs * scales[i];
      g.font = `italic 700 ${size}px ${family}`;
      y += (size * lineHeight) / 2;
      g.fillText(line, b.cx, y);
      y += (size * lineHeight) / 2;
    });

    const y0 = Math.max(0, Math.floor(top - fs * 0.4));
    const y1 = Math.min(H, Math.ceil(bottom + fs * 0.4));
    const data = g.getImageData(0, y0, W, Math.max(1, y1 - y0)).data;
    const pts: number[] = [];
    const step = 2;
    for (let yy = 0; yy < y1 - y0; yy += step) {
      for (let xx = 0; xx < W; xx += step) {
        if (data[(yy * W + xx) * 4 + 3] > 140) pts.push(xx, yy + y0);
      }
    }

    const target = this.dustGeo.getAttribute('aTarget') as BufferAttribute;
    const arr = target.array as Float32Array;
    const count = pts.length / 2;
    const rnd = mulberry32(77);
    if (count > 0) {
      // spread particles evenly over the glyphs, in shuffled order
      const order = new Uint32Array(count);
      for (let i = 0; i < count; i++) order[i] = i;
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }
      for (let k = 0; k < this.dustCount; k++) {
        const j = order[k % count];
        arr[k * 2] = pts[j * 2] + (rnd() - 0.5) * step;
        arr[k * 2 + 1] = pts[j * 2 + 1] + (rnd() - 0.5) * step;
      }
    }
    target.needsUpdate = true;
    return { top, bottom };
  }

  // ── particles ──────────────────────────────────────────────────────────

  emit(x: number, y: number, vx: number, vy: number, life: number, size: number, c: RGB, drag = 0, grav = 0): void {
    if (this.sparks.length >= MAX_SPARKS) return;
    this.sparks.push({ x, y, vx, vy, life, max: life, size, c, drag, grav });
  }

  /** A small puff of sparkles (taps, stars lighting up). */
  sparkle(x: number, y: number, count = 12, c: RGB = GOLD, speed = 80): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random());
      this.emit(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.45 + Math.random() * 0.6, 2 + Math.random() * 3.5, c, 2.2, 0);
    }
  }

  firework(x: number, y: number, c: RGB = GOLD): void {
    const k = Math.min(this.w, this.h) / 400;
    const count = 110;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const v = (90 + Math.random() * 230) * k;
      const mixed: RGB = Math.random() < 0.25 ? [1, 1, 1] : c;
      this.emit(x, y, Math.cos(a) * v, Math.sin(a) * v, 1.2 + Math.random() * 1.1, 3.2 + Math.random() * 4.2, mixed, 1.9, 70 * k);
    }
    this.emit(x, y, 0, 0, 0.32, 54 * k, c);
    this.sparkle(x, y, 24, [1, 1, 1], 50);
  }

  /** A glowing point that travels and leaves a trail (shooting stars, wishes). */
  mover(x0: number, y0: number, x1: number, y1: number, dur: number, c: RGB = GOLD, size = 4, bend = 0): void {
    this.movers.push({ x0, y0, x1, y1, t: 0, dur, c, size, bend, acc: 0 });
  }

  shootingStar(): void {
    const x0 = this.w * (0.1 + Math.random() * 0.8);
    const y0 = this.h * (0.02 + Math.random() * 0.25);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const len = Math.min(this.w, this.h) * (0.35 + Math.random() * 0.3);
    this.mover(x0, y0, x0 + dir * len, y0 + len * 0.55, 0.7 + Math.random() * 0.3, ICE, 3.2);
  }

  private stepParticles(dt: number): void {
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const m = this.movers[i];
      m.t += dt / m.dur;
      const t = Math.min(1, m.t);
      const e = t * t * (3 - 2 * t);
      const nx = -(m.y1 - m.y0);
      const ny = m.x1 - m.x0;
      const arc = Math.sin(t * Math.PI) * m.bend;
      const x = lerp(m.x0, m.x1, e) + nx * arc;
      const y = lerp(m.y0, m.y1, e) + ny * arc;
      const fade = 1 - t * 0.5;
      this.emit(x, y, 0, 0, Math.max(0.05, dt * 1.6), m.size * 3.4 * fade, m.c);
      // trail density is per second, not per frame, so it looks the same on any phone
      m.acc += dt * 110;
      while (m.acc >= 1) {
        m.acc -= 1;
        this.emit(
          x + (Math.random() - 0.5) * 4,
          y + (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18 + 12,
          0.5 + Math.random() * 0.7,
          m.size * (0.6 + Math.random() * 0.8) * fade,
          m.c,
          1,
          0,
        );
      }
      if (m.t >= 1) this.movers.splice(i, 1);
    }

    const pos = this.sparkGeo.getAttribute('position') as BufferAttribute;
    const size = this.sparkGeo.getAttribute('aSize') as BufferAttribute;
    const col = this.sparkGeo.getAttribute('aColor') as BufferAttribute;
    const pa = pos.array as Float32Array;
    const sa = size.array as Float32Array;
    const ca = col.array as Float32Array;
    let n = 0;
    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.life / p.max;
      pa[n * 3] = p.x;
      pa[n * 3 + 1] = p.y;
      sa[n] = p.size * (0.5 + 0.5 * k);
      ca[n * 4] = p.c[0];
      ca[n * 4 + 1] = p.c[1];
      ca[n * 4 + 2] = p.c[2];
      ca[n * 4 + 3] = k * (0.75 + 0.25 * Math.sin(p.life * 40 + i));
      this.sparks[n++] = p;
    }
    this.sparks.length = n;
    this.sparkGeo.setDrawRange(0, n);
    pos.needsUpdate = true;
    size.needsUpdate = true;
    col.needsUpdate = true;
  }

  // ── frame ──────────────────────────────────────────────────────────────

  private writeHero(): void {
    const center = this.heroGeo.getAttribute('aCenter') as BufferAttribute;
    const p = this.heroGeo.getAttribute('aP') as BufferAttribute;
    const q = this.heroGeo.getAttribute('aQ') as BufferAttribute;
    const ca = center.array as Float32Array;
    const pa = p.array as Float32Array;
    const qa = q.array as Float32Array;
    const unit = Math.max(0.85, Math.min(1.35, Math.min(this.w, this.h) / 420));
    // when the heart is drawn small, shrink its stars so they stay separate points
    const spacing = 0.256 * this.heartRadius * this.state.heartScale;
    const crowd = lerp(1, Math.max(0.42, Math.min(1, spacing / (40 * unit))), this.state.mix);
    for (let i = 0; i < N; i++) {
      const s = this.stars[i];
      const radius = lerp(14, 46, s.lit) * (1 + s.flare * 0.9) * s.scale * unit * crowd;
      for (let v = 0; v < 4; v++) {
        ca[i * 8 + v * 2] = s.x;
        ca[i * 8 + v * 2 + 1] = s.y;
        pa[i * 16 + v * 4] = s.lit;
        pa[i * 16 + v * 4 + 1] = s.flare;
        pa[i * 16 + v * 4 + 2] = radius;
        pa[i * 16 + v * 4 + 3] = s.alpha;
        qa[i * 8 + v * 2] = s.tint;
      }
    }
    center.needsUpdate = true;
    p.needsUpdate = true;
    q.needsUpdate = true;
  }

  private writeLines(): void {
    const posAttr = this.lineGeo.getAttribute('aPos') as BufferAttribute;
    const lAttr = this.lineGeo.getAttribute('aL') as BufferAttribute;
    const pa = posAttr.array as Float32Array;
    const la = lAttr.array as Float32Array;
    const half = 1.5;
    for (let i = 0; i < N; i++) {
      const a = this.stars[i];
      const b = this.stars[(i + 1) % N];
      const prog = this.lines[i].p * Math.min(a.alpha, b.alpha);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const gap = Math.min(13, len * 0.28); // stop short of each star, like a star chart
      const x0 = a.x + ux * gap;
      const y0 = a.y + uy * gap;
      const x1 = b.x - ux * gap;
      const y1 = b.y - uy * gap;
      const nx = -uy * half;
      const ny = ux * half;
      const quad = [x0 - nx, y0 - ny, 0, -1, x0 + nx, y0 + ny, 0, 1, x1 + nx, y1 + ny, 1, 1, x1 - nx, y1 - ny, 1, -1];
      for (let v = 0; v < 4; v++) {
        pa[i * 8 + v * 2] = quad[v * 4];
        pa[i * 8 + v * 2 + 1] = quad[v * 4 + 1];
        la[i * 12 + v * 3] = quad[v * 4 + 2];
        la[i * 12 + v * 3 + 1] = quad[v * 4 + 3];
        la[i * 12 + v * 3 + 2] = prog;
      }
    }
    posAttr.needsUpdate = true;
    lAttr.needsUpdate = true;
  }

  /** Call once per animation frame. */
  frame = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;

    const s = this.state;
    this.par.x += (this.parTarget.x - this.par.x) * Math.min(1, dt * 3);
    this.par.y += (this.parTarget.y - this.par.y) * Math.min(1, dt * 3);

    this.shared.uTime.value = this.time;
    this.bgMat.uniforms.uDawn.value = s.dawn;
    this.bgMat.uniforms.uGlow.value = s.glow;
    this.bgMat.uniforms.uDim.value = s.dim;
    this.starsMat.uniforms.uBright.value = s.starBright;
    this.dustMat.uniforms.uMorph.value = s.morph;
    this.dustMat.uniforms.uAlpha.value = s.dustAlpha;
    this.lineMat.uniforms.uAlpha.value = s.lineAlpha;

    this.place();
    // falling stars shed a little light on the way down
    for (const star of this.stars) {
      if (star.fall > 0.03 && star.fall < 0.97 && star.alpha > 0.1 && Math.random() < dt * 45) {
        this.emit(star.x, star.y, (Math.random() - 0.5) * 14, -10 - Math.random() * 20, 0.4 + Math.random() * 0.4, 2 + Math.random() * 2, GOLD, 1, 0);
      }
    }
    this.onFrame?.(dt);
    this.writeHero();
    this.writeLines();
    this.stepParticles(dt);
    this.renderer.render(this.scene, this.camera);
  };

  pause(paused: boolean): void {
    this.running = !paused;
    this.last = performance.now();
  }
}

export interface TextBox {
  cx: number;
  cy: number;
  maxW: number;
  maxH: number;
}

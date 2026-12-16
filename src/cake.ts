/**
 * The birthday cake: an SVG cake with 25 candles and CSS flames.
 * Flames can be blown out (microphone level) or swiped out with a finger.
 */
import { N, mulberry32, type Pt } from './shapes';

const W = 360;
const H = 300;
const SVG = 'http://www.w3.org/2000/svg';

interface Candle {
  x: number; // base position on the cake top, in local px
  y: number;
  h: number;
  lit: boolean;
  flame: HTMLElement;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent?.appendChild(el);
  return el;
}

export class Cake {
  candles: Candle[] = [];
  /** Called whenever the number of burning candles changes. */
  onCount: ((lit: number) => void) | null = null;
  /** Called when a single flame goes out, with its screen position. */
  onOut: ((p: Pt) => void) | null = null;

  private box: HTMLElement;
  private flames: HTMLElement;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private budget = 0;
  private lean = 0;
  private fingers = false;
  private lastPointer: Pt | null = null;

  constructor(private layer: HTMLElement, piping: string) {
    const rnd = mulberry32(25);
    this.box = document.createElement('div');
    this.box.className = 'cake';
    this.box.style.width = `${W}px`;
    this.box.style.height = `${H}px`;

    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'cake-art' });
    root.innerHTML = `
      <defs>
        <linearGradient id="cakeSide" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#5a2238"/><stop offset=".3" stop-color="#b25777"/>
          <stop offset=".5" stop-color="#cf7191"/><stop offset=".72" stop-color="#a04a69"/>
          <stop offset="1" stop-color="#4f1d31"/>
        </linearGradient>
        <radialGradient id="cakeTop" cx=".5" cy=".4" r=".7">
          <stop offset="0" stop-color="#fff6ea"/><stop offset="1" stop-color="#efd0bb"/>
        </radialGradient>
        <linearGradient id="plate" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#e6ddf0"/><stop offset="1" stop-color="#8d84a6"/>
        </linearGradient>
      </defs>
      <ellipse cx="180" cy="262" rx="150" ry="20" fill="#000" opacity=".35"/>
      <ellipse cx="180" cy="240" rx="172" ry="40" fill="url(#plate)"/>
      <ellipse cx="180" cy="237" rx="150" ry="33" fill="#6c6486" opacity=".55"/>
      <path d="M48,150 L48,228 A132,30 0 0 0 312,228 L312,150 Z" fill="url(#cakeSide)"/>
    `;

    // icing: top surface + drips down the front
    let drips = 'M48,150 ';
    const count = 13;
    for (let k = 0; k < count; k++) {
      const a0 = Math.PI - (k * Math.PI) / count;
      const a1 = Math.PI - ((k + 1) * Math.PI) / count;
      const x0 = 180 + 132 * Math.cos(a0);
      const y0 = 150 + 30 * Math.sin(a0);
      const x1 = 180 + 132 * Math.cos(a1);
      const y1 = 150 + 30 * Math.sin(a1);
      const len = 7 + rnd() * 20;
      const xm = (x0 + x1) / 2;
      const ym = (y0 + y1) / 2;
      drips += `L${x0.toFixed(1)},${(y0 + len * 0.35).toFixed(1)} `;
      drips += `Q${x0.toFixed(1)},${(y0 + len).toFixed(1)} ${xm.toFixed(1)},${(ym + len).toFixed(1)} `;
      drips += `Q${x1.toFixed(1)},${(y1 + len).toFixed(1)} ${x1.toFixed(1)},${(y1 + len * 0.35).toFixed(1)} `;
    }
    drips += 'L312,150 Z';
    svg('path', { d: drips, fill: '#f3d8c4' }, root);
    svg('ellipse', { cx: 180, cy: 150, rx: 132, ry: 30, fill: 'url(#cakeTop)' }, root);

    const text = svg('text', { x: 180, y: 243, 'text-anchor': 'middle', class: 'cake-piping' }, root);
    text.textContent = piping;

    // 25 candles in three staggered rows, drawn back to front
    const rows: [number, number, number, number][] = [
      [138, 8, 88, 45],
      [150, 9, 108, 42],
      [162, 8, 88, 39],
    ];
    const colours = ['#ffd3df', '#fff0c4', '#cfe6ff', '#e4d6ff', '#d6f5e3'];
    this.flames = document.createElement('div');
    this.flames.className = 'flames';
    for (const [y, n, half, h0] of rows) {
      for (let i = 0; i < n; i++) {
        const x = 180 - half + (2 * half * i) / (n - 1) + (rnd() - 0.5) * 4;
        const h = h0 + (rnd() - 0.5) * 9;
        const colour = colours[Math.floor(rnd() * colours.length)];
        svg('rect', { x: x - 3, y: y - h, width: 6, height: h, rx: 2, fill: colour }, root);
        svg('rect', { x: x - 3, y: y - h, width: 2, height: h, rx: 1, fill: '#fff', opacity: 0.45 }, root);
        svg('line', { x1: x, y1: y - h, x2: x, y2: y - h - 4, stroke: '#2b1d1d', 'stroke-width': 1.2, 'stroke-linecap': 'round' }, root);

        const holder = document.createElement('div');
        holder.className = 'flame-holder';
        holder.style.left = `${x}px`;
        holder.style.top = `${y - h - 3}px`;
        const flame = document.createElement('div');
        flame.className = 'flame';
        flame.style.setProperty('--d', `${(0.14 + rnd() * 0.16).toFixed(3)}s`);
        flame.style.setProperty('--o', `${(-rnd() * 0.3).toFixed(3)}s`);
        holder.appendChild(flame);
        this.flames.appendChild(holder);
        this.candles.push({ x, y, h, lit: false, flame });
      }
    }

    const glow = document.createElement('div');
    glow.className = 'cake-glow';
    this.box.append(root, glow, this.flames);
    layer.appendChild(this.box);
    this.setLit();
    this.layout();

    layer.addEventListener('pointerdown', (e) => this.touch(e, true));
    layer.addEventListener('pointermove', (e) => this.touch(e, false));
    const lift = () => (this.lastPointer = null);
    layer.addEventListener('pointerup', lift);
    layer.addEventListener('pointercancel', lift);
  }

  /** Fits the cake to the screen. Call on resize. */
  layout(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.scale = Math.min((w * 0.94) / W, (h * 0.44) / H, 1.7);
    this.ox = w / 2 - (W * this.scale) / 2;
    this.oy = h * 0.6 - (H * this.scale) / 2;
    this.box.style.transform = `translate(${this.ox}px, ${this.oy}px) scale(${this.scale})`;
  }

  /** Screen position of the tip of candle i's wick (where its flame sits). */
  wick(i: number): Pt {
    const c = this.candles[i];
    return { x: this.ox + c.x * this.scale, y: this.oy + (c.y - c.h - 10) * this.scale };
  }

  get litCount(): number {
    return this.candles.reduce((n, c) => n + (c.lit ? 1 : 0), 0);
  }

  private setLit(): void {
    this.box.style.setProperty('--lit', (this.litCount / N).toFixed(3));
  }

  ignite(i: number): void {
    const c = this.candles[i];
    if (c.lit) return;
    c.lit = true;
    c.flame.classList.add('on');
    this.setLit();
    this.onCount?.(this.litCount);
  }

  private extinguish(i: number): void {
    const c = this.candles[i];
    if (!c.lit) return;
    c.lit = false;
    c.flame.classList.remove('on');
    const smoke = document.createElement('div');
    smoke.className = 'smoke';
    c.flame.parentElement!.appendChild(smoke);
    smoke.addEventListener('animationend', () => smoke.remove());
    this.setLit();
    this.onOut?.(this.wick(i));
    this.onCount?.(this.litCount);
  }

  /**
   * Feed the microphone level (0..1) every frame. Flames lean with her
   * breath; a strong, steady blow takes about two seconds to clear the cake.
   */
  blow(level: number, dt: number): void {
    this.lean += (level - this.lean) * Math.min(1, dt * 12);
    this.flames.style.setProperty('--lean', `${(this.lean * 34).toFixed(1)}deg`);
    this.flames.style.setProperty('--squash', (1 - this.lean * 0.35).toFixed(3));
    if (level <= 0.05) {
      this.budget = Math.min(this.budget, 0.5);
      return;
    }
    this.budget += Math.pow(level, 1.3) * dt * 14;
    while (this.budget >= 1) {
      this.budget -= 1;
      const lit = this.candles.map((c, i) => (c.lit ? i : -1)).filter((i) => i >= 0);
      if (!lit.length) return;
      this.extinguish(lit[Math.floor(Math.random() * lit.length)]);
    }
  }

  /** Lets her put flames out by swiping or tapping them. */
  enableFingers(on: boolean): void {
    this.fingers = on;
    this.layer.classList.toggle('touchable', on);
  }

  private touch(e: PointerEvent, down: boolean): void {
    if (!this.fingers) return;
    const p = { x: (e.clientX - this.ox) / this.scale, y: (e.clientY - this.oy) / this.scale };
    const from = down || !this.lastPointer ? p : this.lastPointer;
    this.lastPointer = p;
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const len2 = dx * dx + dy * dy;
    this.candles.forEach((c, i) => {
      if (!c.lit) return;
      const fx = c.x;
      const fy = c.y - c.h - 12;
      // distance from the flame to the swipe segment
      const t = len2 ? Math.max(0, Math.min(1, ((fx - from.x) * dx + (fy - from.y) * dy) / len2)) : 0;
      if (Math.hypot(from.x + dx * t - fx, from.y + dy * t - fy) < 20) this.extinguish(i);
    });
  }
}

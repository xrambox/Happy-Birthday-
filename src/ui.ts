/** Small DOM helpers: captions, fades, buttons, and the keepsake poster. */
import gsap from 'gsap';
import { onLang, t } from './content';
import { heartPoints, mulberry32 } from './shapes';

export const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};

/** Waits on GSAP's clock, so `?fast` (used for testing) speeds everything up together. */
export const wait = (seconds: number) => new Promise<void>((resolve) => gsap.delayedCall(seconds, resolve));

export function fadeIn(el: HTMLElement, duration = 0.7, rise = 0): Promise<void> {
  el.hidden = false;
  gsap.killTweensOf(el);
  return new Promise((resolve) => {
    // only touch `transform` when asked to: some elements are positioned with it
    const from: gsap.TweenVars = rise ? { autoAlpha: 0, y: rise } : { autoAlpha: 0 };
    const to: gsap.TweenVars = { autoAlpha: 1, duration, ease: 'power2.out', onComplete: resolve };
    if (rise) to.y = 0;
    gsap.fromTo(el, from, to);
  });
}

export function fadeOut(el: HTMLElement, duration = 0.45): Promise<void> {
  if (el.hidden) return Promise.resolve();
  gsap.killTweensOf(el);
  return new Promise((resolve) => {
    gsap.to(el, {
      autoAlpha: 0,
      duration,
      ease: 'power1.in',
      onComplete: () => {
        el.hidden = true;
        resolve();
      },
    });
  });
}

/**
 * Text that can change with the language: pass a function such as
 * `() => t().cake.lead` and it is re-read whenever she switches language.
 */
export type Words = string | (() => string);
const read = (words: Words): string => (typeof words === 'function' ? words() : words);

const bound = new Map<HTMLElement, () => string>();
onLang(() => bound.forEach((get, el) => (el.textContent = get())));

/** Sets an element's text and keeps it in the current language from then on. */
export function bind(el: HTMLElement, words: () => string): void {
  bound.set(el, words);
  el.textContent = words();
}

/** A line of text that drifts into focus word by word. */
export class Caption {
  private token = 0;
  private visible = false;
  private source: Words = '';

  constructor(private el: HTMLElement) {
    // if she switches language mid-sentence, swap the words in place
    onLang(() => {
      if (this.visible) this.render(false);
    });
  }

  private render(animate: boolean): number {
    const words = read(this.source).split(' ');
    this.el.replaceChildren();
    words.forEach((word, i) => {
      const span = document.createElement('span');
      span.className = animate ? 'w' : 'w still';
      span.textContent = word;
      span.style.animationDelay = `${i * 0.075}s`;
      this.el.append(span, ' ');
    });
    return words.length;
  }

  /** Replaces whatever is showing. Resolves once the new line has settled. */
  async show(text: Words): Promise<void> {
    const mine = ++this.token;
    if (this.visible) await this.fade();
    if (mine !== this.token) return;
    this.source = text;
    const count = this.render(true);
    this.el.style.opacity = '1';
    this.el.hidden = false;
    this.visible = true;
    await wait(0.5 + count * 0.075);
  }

  /** Shows a line, holds it long enough to read, then clears it. */
  async say(text: Words, hold?: number): Promise<void> {
    const mine = this.token + 1;
    await this.show(text);
    if (mine !== this.token) return;
    await wait(hold ?? 1.1 + read(text).length * 0.042);
    if (mine !== this.token) return;
    await this.hide();
  }

  private fade(): Promise<void> {
    return new Promise((resolve) => {
      gsap.to(this.el, { opacity: 0, duration: 0.45, ease: 'power1.in', onComplete: resolve });
    });
  }

  async hide(): Promise<void> {
    if (!this.visible) return;
    const mine = ++this.token;
    await this.fade();
    if (mine === this.token) {
      this.visible = false;
      this.el.replaceChildren();
    }
  }
}

/** Shows a button, resolves when it is pressed, then hides it. */
export function pressed(button: HTMLElement, label: () => string): Promise<void> {
  bind(button, label);
  void fadeIn(button, 0.8, 12);
  return new Promise((resolve) => {
    button.addEventListener(
      'click',
      () => {
        void fadeOut(button, 0.3);
        resolve();
      },
      { once: true },
    );
  });
}

/** A number that floats up from a star as it lights. */
export function floatNumber(layer: HTMLElement, n: number, x: number, y: number): void {
  const el = document.createElement('span');
  el.className = 'floater';
  el.textContent = String(n);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

// ── keepsake poster ────────────────────────────────────────────────────────

function drawPoster(): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const rnd = mulberry32(2025);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#04050d');
  sky.addColorStop(0.62, '#150f2c');
  sky.addColorStop(0.86, '#59294d');
  sky.addColorStop(1, '#c8694f');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.92;
    const r = 0.5 + rnd() * rnd() * 2.2;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,236,210' : '200,215,255'},${0.15 + rnd() * 0.6})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  const cx = W / 2;
  const cy = 560;
  const R = 300;
  const pts = heartPoints().map((p) => ({ x: cx + p.x * R, y: cy - p.y * R }));

  g.strokeStyle = 'rgba(255,226,180,0.55)';
  g.lineWidth = 2;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    g.beginPath();
    g.moveTo(a.x + ux * 20, a.y + uy * 20);
    g.lineTo(b.x - ux * 20, b.y - uy * 20);
    g.stroke();
  });

  for (const p of pts) {
    const halo = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 46);
    halo.addColorStop(0, 'rgba(255,248,235,1)');
    halo.addColorStop(0.12, 'rgba(255,226,170,0.85)');
    halo.addColorStop(0.4, 'rgba(255,190,130,0.16)');
    halo.addColorStop(1, 'rgba(255,190,130,0)');
    g.fillStyle = halo;
    g.fillRect(p.x - 46, p.y - 46, 92, 92);
    g.strokeStyle = 'rgba(255,236,205,0.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(p.x - 30, p.y);
    g.lineTo(p.x + 30, p.y);
    g.moveTo(p.x, p.y - 30);
    g.lineTo(p.x, p.y + 30);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';

  const poster = t().poster;
  const serif = '"Cormorant Garamond", Georgia, serif';
  /** Draws a centred line, shrinking the font if it would not fit. */
  const line = (text: string, y: number, size: number, font: (px: number) => string) => {
    g.font = font(size);
    const width = g.measureText(text).width;
    if (width > W - 140) g.font = font((size * (W - 140)) / width);
    g.fillText(text, cx, y);
  };
  g.textAlign = 'center';
  g.fillStyle = '#fbf1e2';
  line(poster.title, 1035, 112, (px) => `italic 500 ${px}px ${serif}`);
  g.fillStyle = 'rgba(251,241,226,0.86)';
  line(poster.subtitle.toUpperCase().split('').join('\u200A'), 1108, 32, (px) => `400 ${px}px ${serif}`);
  g.fillStyle = '#fff3e0';
  line(poster.footer, 1228, 54, (px) => `500 ${px}px "Caveat", cursive`);
  return canvas;
}

/** Saves the constellation as an image: share sheet on phones, download elsewhere. */
export async function savePoster(): Promise<void> {
  const canvas = drawPoster();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const poster = t().poster;
  const file = new File([blob], poster.filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: poster.title });
      return;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return; // she closed the sheet
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = poster.filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

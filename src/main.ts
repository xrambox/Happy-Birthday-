/**
 * A Sky for Bubu: the story, start to finish.
 *
 *   gate → intro → stars → reveal → explore → cake → letter → finale
 *
 * All wording, photos and the letter live in content.ts, in German and
 * English. Text is always read through t() at the moment it is shown, and
 * anything already on screen is re-read when the language button is pressed.
 */
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/700-italic.css';
import '@fontsource/caveat/500.css';
import './style.css';

import gsap from 'gsap';
import { AudioEngine, MELODY } from './audio';
import { Cake } from './cake';
import { content, getLang, onLang, setLang, t } from './content';
import { N } from './shapes';
import { GOLD, ICE, LILAC, ROSE, Sky, WARM, type RGB, type TextBox } from './sky';
import { $, Caption, bind, fadeIn, fadeOut, floatNumber, pressed, savePoster, vibrate, wait } from './ui';

// ── setup ──────────────────────────────────────────────────────────────────

const ACTS = ['intro', 'stars', 'reveal', 'explore', 'cake', 'letter', 'final'] as const;
const params = new URLSearchParams(location.search);
/** `?act=cake` jumps straight to an act while you are editing. */
const startAt = Math.max(0, ACTS.indexOf(params.get('act') as (typeof ACTS)[number]));
/** `?fast=6` plays every animation 6× faster (for testing). */
if (params.has('fast')) gsap.globalTimeline.timeScale(Number(params.get('fast')) || 6);

const canvas = $<HTMLCanvasElement>('#sky');
const audio = new AudioEngine();
const centre = new Caption($('#caption'));
const top = new Caption($('#top'));
const cta = $('#cta');
const hint = $('#hint');
const PALETTE: RGB[] = [GOLD, ROSE, LILAC, ICE, WARM];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

let sky: Sky;
let cake: Cake | null = null;
let ringIndex = -1;
const frameHooks = new Set<(dt: number) => void>();
/** Re-run on resize, so things placed relative to the sky stay put. */
const relayout = new Set<() => void>();

function boot(): void {
  languageButton();
  fillGate();
  onLang(fillGate);
  try {
    sky = new Sky(canvas);
  } catch (err) {
    console.error(err);
    $('#open').hidden = true;
    $('[data-gate="hint"]').textContent = 'WebGL fehlt. Bitte in Chrome oder Safari öffnen. · Please open in Chrome or Safari.';
    return;
  }

  const ring = $('#ring');
  sky.onFrame = (dt) => {
    if (ringIndex >= 0) {
      const s = sky.stars[ringIndex];
      ring.style.transform = `translate(${s.x}px, ${s.y}px)`;
    }
    frameHooks.forEach((fn) => fn(dt));
  };
  gsap.ticker.add(sky.frame);

  window.addEventListener('resize', () => {
    sky.resize();
    cake?.layout();
    relayout.forEach((fn) => fn());
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.suspend();
      sky.pause(true);
    } else {
      audio.resume();
      sky.pause(false);
      keepAwake();
    }
  });

  // Browsers can pause audio after an interruption; any touch brings it back.
  for (const type of ['pointerup', 'touchend', 'click'] as const) {
    window.addEventListener(type, () => audio.resume(), { capture: true, passive: true });
  }

  // The sky leans a little with the mouse, or with the phone's tilt.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') sky.parallax((e.clientX / sky.w - 0.5) * 2, (e.clientY / sky.h - 0.5) * 2);
  });
  const Orientation = (window as any).DeviceOrientationEvent;
  if (Orientation && typeof Orientation.requestPermission !== 'function') {
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      sky.parallax(clamp(e.gamma / 28), clamp((e.beta - 45) / 28));
    });
  }

  // Every touch on the sky leaves a little light.
  canvas.addEventListener('pointerdown', (e) => sky.sparkle(e.clientX, e.clientY, 5, ICE, 46));

  (window as any).__sky = { sky, audio, gsap };
  void run();
}

/** German by default; the button at the top right switches to English and back. */
function languageButton(): void {
  const button = $('#lang');
  const paint = () => {
    button.textContent = t().switchTo;
    document.title = t().title;
  };
  button.addEventListener('click', () => setLang(getLang() === 'de' ? 'en' : 'de'));
  onLang(paint);
  paint();
}

async function run(): Promise<void> {
  await gate();
  prime(startAt);
  if (startAt <= 0) await intro();
  if (startAt <= 1) await lightTheStars();
  if (startAt <= 2) await reveal();
  if (startAt <= 3) await explore();
  if (startAt <= 4) await makeAWish();
  if (startAt <= 5) await letter();
  await finale();
}

/** Puts the sky in the state it would be in at the start of a later act. */
function prime(act: number): void {
  if (act >= 2) {
    sky.stars.forEach((s) => Object.assign(s, { lit: 1, alpha: 1 }));
    sky.lines.forEach((l, i) => (l.p = i < N - 1 ? 1 : 0));
    sky.state.starBright = 0.55;
  }
  if (act >= 3) {
    sky.lines[N - 1].p = 1;
    Object.assign(sky.state, { mix: 1, glow: 1, dustAlpha: 0.8, starBright: 0.8 });
  }
  if (act >= 5) {
    sky.stars.forEach((s) => (s.alpha = 0));
    sky.state.lineAlpha = 0;
  }
}

function keepAwake(): void {
  try {
    void (navigator as any).wakeLock?.request('screen').catch(() => {});
  } catch {
    /* unsupported */
  }
}

function fireworks(count: number, every = 0.34, sound = true): void {
  for (let i = 0; i < count; i++) {
    gsap.delayedCall(i * every + Math.random() * 0.12, () => {
      sky.firework(sky.w * rand(0.14, 0.86), sky.h * rand(0.12, 0.62), PALETTE[i % PALETTE.length]);
      if (sound) audio.boom();
    });
  }
}

// ── 0 · the gate ───────────────────────────────────────────────────────────

function fillGate(): void {
  document.querySelectorAll<HTMLElement>('[data-gate]').forEach((el) => {
    const key = el.dataset.gate!;
    el.textContent = key === 'name' ? content.her.name : (t().gate as Record<string, string>)[key];
  });
}

function countdownText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const d = Math.floor(s / 86400);
  return `${d ? `${d}d ` : ''}${two(Math.floor((s % 86400) / 3600))}h ${two(Math.floor((s % 3600) / 60))}m ${two(s % 60)}s`;
}

async function gate(): Promise<void> {
  const gateEl = $('#gate');
  const open = $('#open');
  const lock = $('#lock');
  gsap.from(gateEl.children, { autoAlpha: 0, y: 14, duration: 1.4, stagger: 0.22, ease: 'power2.out', delay: 0.3 });

  const opensAt = content.opensAt ? Date.parse(content.opensAt) : NaN;
  const hasKey = params.get('key') === content.previewKey;
  if (!Number.isNaN(opensAt) && Date.now() < opensAt && !hasKey) {
    open.hidden = true;
    lock.hidden = false;
    await new Promise<void>((resolve) => {
      const tick = () => {
        const ms = opensAt - Date.now();
        if (ms <= 0) return resolve();
        $('#countdown').textContent = countdownText(ms);
        window.setTimeout(tick, 250);
      };
      tick();
    });
    await fadeOut(lock);
    await fadeIn(open, 1, 10);
  }

  await new Promise<void>((resolve) => {
    open.addEventListener(
      'click',
      () => {
        audio.unlock(); // must happen inside the tap
        resolve();
      },
      { once: true },
    );
  });
  vibrate(12);
  keepAwake();
  const r = open.getBoundingClientRect();
  sky.sparkle(r.left + r.width / 2, r.top + r.height / 2, 40, GOLD, 220);
  audio.bell(84, 0, 0.25, 3);
  audio.bell(91, 0.09, 0.12, 3);
  audio.ambient('drone');
  await fadeOut(gateEl, 1.3);
}

// ── 1 · "it's a little dark in here" ───────────────────────────────────────

async function intro(): Promise<void> {
  gsap.to(sky.state, { starBright: 0.55, duration: 8, ease: 'power1.inOut' });
  await wait(0.7);
  for (let i = 0; i < t().intro.length; i++) await centre.say(() => t().intro[i] ?? '');
}

// ── 2 · she lights 25 stars, and plays the song without knowing ────────────

function lightStar(i: number): void {
  const s = sky.stars[i];
  gsap.to(s, { lit: 1, duration: 0.5, ease: 'power2.out' });
  gsap.fromTo(s, { flare: 1 }, { flare: 0, duration: 1.2, ease: 'power2.out' });
  if (i > 0) gsap.to(sky.lines[i - 1], { p: 1, duration: 0.5, ease: 'power1.out' });
  audio.bell(MELODY[i], 0, 0.55);
  sky.sparkle(s.x, s.y, 16, GOLD, 90);
  floatNumber($('#floaters'), i + 1, s.x, s.y);
  vibrate(8);
}

async function lightTheStars(): Promise<void> {
  const ring = $('#ring');
  const ringHint = $('#ring-hint');
  const counter = $('#counter');
  const two = (n: number) => String(n).padStart(2, '0');

  sky.stars.forEach((s, i) => gsap.to(s, { alpha: 1, duration: 1.4, delay: i * 0.05 }));
  await wait(1.4);

  let next = 0;
  let lastLit = 0;
  let down = false;
  ringIndex = 0;
  bind(ringHint, () => (next === 0 ? t().sky.firstHint : ''));
  counter.textContent = `${two(0)} · ${N}`;
  void fadeIn(ring, 0.8);
  void fadeIn(counter, 0.8);

  await new Promise<void>((resolve) => {
    const tryLight = (x: number, y: number) => {
      if (next >= N) return;
      const s = sky.stars[next];
      const reach = Math.max(46, Math.min(sky.w, sky.h) * 0.11);
      const now = performance.now();
      if (Math.hypot(x - s.x, y - s.y) > reach || now - lastLit < 130) return;
      lastLit = now;
      lightStar(next);
      next++;
      counter.textContent = `${two(next)} · ${N}`;
      if (next === 1) ringHint.textContent = '';
      const count = next;
      if (t().sky.milestones[count]) void top.say(() => t().sky.milestones[count] ?? '', 1.9);
      if (next < N) {
        ringIndex = next;
      } else {
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        resolve();
      }
    };
    // tap each star, or drag a finger from star to star
    const onDown = (e: PointerEvent) => {
      down = true;
      tryLight(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (down) tryLight(e.clientX, e.clientY);
    };
    const onUp = () => (down = false);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  ringIndex = -1;
  void fadeOut(ring, 0.4);
  void fadeOut(counter, 0.8);
}

// ── 3 · the reveal ─────────────────────────────────────────────────────────

/** Where the stardust words go. Stacked on a phone, wider on a laptop. */
function wordLayout(): { lines: string[]; scales: number[]; box: () => TextBox } {
  const words = t().reveal.words.map((w) => (typeof w === 'string' ? { text: w, scale: 1 } : { text: w[0], scale: w[1] }));
  const wide = sky.w > sky.h * 1.25 && words.length > 2;
  // on a wide screen everything but the last line (her name) shares one line
  const rows = wide ? [{ text: words.slice(0, -1).map((w) => w.text).join(' '), scale: 1 }, words[words.length - 1]] : words;
  const box = () => ({ cx: sky.w / 2, cy: sky.h * 0.53, maxW: sky.w * 0.86, maxH: sky.h * (wide ? 0.44 : 0.36) });
  return { lines: rows.map((r) => r.text), scales: rows.map((r) => r.scale), box };
}

async function reveal(): Promise<void> {
  const tagline = $('#tagline');

  await wait(1.2);
  for (let i = 0; i < t().reveal.before.length; i++) await top.say(() => t().reveal.before[i] ?? '', 1.25);

  // the scattered stars find their shape
  audio.duck(0, 2.5);
  audio.whoosh(3);
  gsap.to(sky.state, { mix: 1, duration: 3.2, ease: 'power3.inOut' });
  gsap.to(sky.state, { glow: 1, dustAlpha: 0.9, starBright: 0.8, duration: 4.5, ease: 'power1.inOut' });
  gsap.to(sky.lines[N - 1], { p: 1, duration: 0.9, delay: 2.9 });
  await wait(3.7);
  sky.stars.forEach((s, i) => gsap.fromTo(s, { flare: 0.9 }, { flare: 0, duration: 1.3, delay: i * 0.035 }));
  audio.sparkle(9, 0.08);
  vibrate([20, 40, 20]);
  await wait(1.2);
  for (let i = 0; i < t().reveal.after.length; i++) await top.say(() => t().reveal.after[i] ?? '');

  // the sky plays her song back, and the dust gathers into words
  await document.fonts.load('italic 700 100px "Cormorant Garamond"').catch(() => {});
  const setWords = () => {
    const words = wordLayout();
    return sky.setText(words.lines, words.scales, words.box);
  };
  let text = setWords();
  const heartScale = sky.w > sky.h * 1.25 ? 0.3 : 0.4;
  const heartY = () => Math.max(0.12, (text.top - sky.heartRadius * heartScale * 0.95 - sky.h * 0.025) / sky.h);
  let settled = false;
  /** Lays the words out again: after a resize, or when the language changes. */
  const place = () => {
    text = setWords();
    if (settled) sky.state.heartY = heartY();
    tagline.style.top = `${text.bottom + sky.h * 0.03}px`;
  };
  relayout.add(place);
  const stopLang = onLang(place);

  const { onsets } = audio.playSong(0.5);
  onsets.forEach((time, i) => {
    gsap.delayedCall(time, () => {
      const s = sky.stars[i];
      gsap.fromTo(s, { flare: 1 }, { flare: 0, duration: 1, ease: 'power2.out' });
      sky.sparkle(s.x, s.y, 9, i % 2 ? ROSE : GOLD, 70);
      if (i % 5 === 4) sky.shootingStar();
    });
  });
  gsap.to(sky.state, {
    heartY: heartY(),
    heartScale,
    duration: onsets[19] - onsets[14],
    delay: onsets[14],
    ease: 'power2.inOut',
  });
  gsap.to(sky.state, { morph: 1, duration: onsets[24] - onsets[19] + 0.9, delay: onsets[19], ease: 'power1.inOut' });
  await wait(onsets[24] + 0.15);

  // the last note
  settled = true;
  audio.chord();
  vibrate([40, 60, 40, 60, 120]);
  fireworks(7);
  gsap.fromTo(sky.state, { dim: 1.9 }, { dim: 1, duration: 1.6, ease: 'power2.out' });
  bind(tagline, () => t().reveal.tagline);
  place();
  await wait(2.2);
  void fadeIn(tagline, 1.6, 10);

  // keep celebrating quietly until she moves on
  let celebrating = true;
  void (async () => {
    while (celebrating) {
      await wait(rand(1.2, 2.6));
      if (!celebrating) break;
      if (Math.random() < 0.55) sky.shootingStar();
      else sky.firework(sky.w * rand(0.15, 0.85), sky.h * rand(0.1, 0.3), PALETTE[Math.floor(rand(0, 5))]);
    }
  })();
  await wait(1.8);
  await pressed(cta, () => t().reveal.button);
  celebrating = false;
  relayout.delete(place);
  stopLang();
  void fadeOut(tagline, 0.8);
}

// ── 4 · every star is holding something ────────────────────────────────────

/** How many stars she has to open before the "make a wish" button shows. */
const MIN_STARS_OPENED = 3;

async function explore(): Promise<void> {
  const wrap = $('#card');
  const img = $<HTMLImageElement>('#card-img');
  const figure = $('#card-photo');
  const nextBtn = $('#card-next');
  const opened = new Set<number>();
  let current = -1;
  let ctaShown = false;

  // fetch the photos now, so each card opens with its picture already there
  for (const note of content.stars) if (note.photo) new Image().src = note.photo;

  gsap.to(sky.state, { morph: 0, heartY: 0.52, heartScale: 1, duration: 2.4, ease: 'power2.inOut' });
  gsap.to(sky.state, { dustAlpha: 0.7, glow: 0.8, lineAlpha: 1, duration: 2.4 });
  audio.ambient('drone');
  audio.duck(1, 3);
  await wait(2.2);
  void top.show(() => t().explore.caption);
  bind(hint, () => t().explore.hint);
  void fadeIn(hint, 1);

  // unopened stars take turns glinting, to invite a touch
  const glint = (dt: number) => {
    if (Math.random() < dt * 1.6) {
      const i = Math.floor(Math.random() * N);
      if (!opened.has(i) && sky.stars[i].flare < 0.05) {
        gsap.fromTo(sky.stars[i], { flare: 0.55 }, { flare: 0, duration: 1.1, ease: 'power2.out' });
      }
    }
  };
  frameHooks.add(glint);

  const nextUnopened = (from: number): number => {
    for (let k = 1; k <= N; k++) {
      const i = (from + k) % N;
      if (!opened.has(i)) return i;
    }
    return -1;
  };

  /** Writes star i's note into the card, in the current language. */
  const write = (i: number) => {
    const star = content.stars[i];
    const note = star?.[getLang()] ?? { kind: '', text: '' };
    $('#card-kind').textContent = note.kind;
    const textEl = $('#card-text');
    const quote = !!note.by;
    textEl.textContent = quote ? (getLang() === 'de' ? `„${note.text}“` : `“${note.text}”`) : note.text;
    textEl.classList.toggle('is-quote', quote);
    const by = $('#card-by');
    by.hidden = !quote;
    by.textContent = quote ? `— ${note.by}` : '';
    $('#card-num').textContent = `${String(i + 1).padStart(2, '0')} / ${N}`;
    nextBtn.textContent = nextUnopened(i) >= 0 ? t().explore.next : t().explore.done;

    figure.hidden = !star?.photo;
    if (star?.photo && img.getAttribute('src') !== star.photo) {
      img.onerror = () => (figure.hidden = true); // a missing file just leaves the words
      img.src = star.photo;
    }
  };

  const fill = (i: number) => {
    current = i;
    opened.add(i);
    write(i);
    const s = sky.stars[i];
    gsap.to(s, { tint: 1, duration: 0.8 });
    gsap.fromTo(s, { flare: 1 }, { flare: 0, duration: 1.2, ease: 'power2.out' });
    sky.sparkle(s.x, s.y, 14, ROSE, 80);
    audio.bell(MELODY[i], 0, 0.3, 2);
    wrap.querySelector('.card')!.scrollTop = 0;
  };
  const stopLang = onLang(() => {
    if (current >= 0) write(current);
  });

  const openCard = (i: number) => {
    fill(i);
    void fadeOut(hint, 0.3);
    void fadeIn(wrap, 0.5);
    gsap.fromTo('.card', { y: 28, scale: 0.94, rotation: rand(-2.5, 2.5) }, { y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.5)' });
  };

  let done: () => void = () => {};
  const finished = new Promise<void>((resolve) => (done = resolve));

  const closeCard = async () => {
    await fadeOut(wrap, 0.35);
    if (!ctaShown && opened.size >= MIN_STARS_OPENED) {
      ctaShown = true;
      void pressed(cta, () => t().explore.button).then(done);
    }
  };

  const onTap = (e: PointerEvent) => {
    if (!wrap.hidden) return;
    const i = sky.nearest(e.clientX, e.clientY, 42);
    if (i >= 0) openCard(i);
  };
  const onNext = () => {
    const i = nextUnopened(current);
    if (i < 0) return void closeCard();
    gsap.fromTo('.card', { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out' });
    fill(i);
  };
  const onBackdrop = (e: MouseEvent) => {
    if (e.target === wrap) void closeCard();
  };
  const onClose = () => void closeCard();

  canvas.addEventListener('pointerdown', onTap);
  nextBtn.addEventListener('click', onNext);
  wrap.addEventListener('click', onBackdrop);
  $('#card-x').addEventListener('click', onClose);

  await finished;

  canvas.removeEventListener('pointerdown', onTap);
  nextBtn.removeEventListener('click', onNext);
  wrap.removeEventListener('click', onBackdrop);
  $('#card-x').removeEventListener('click', onClose);
  frameHooks.delete(glint);
  stopLang();
  void fadeOut(hint, 0.3);
}

// ── 5 · the stars become candles, and she blows them out ───────────────────

function chooseHowToBlow(): Promise<'mic' | 'fingers'> {
  const panel = $('#choice');
  bind($('#choice-title'), () => t().cake.askTitle);
  bind($('#choice-mic'), () => t().cake.askMic);
  bind($('#choice-fingers'), () => t().cake.askFingers);
  bind($('#choice-note'), () => t().cake.askNote);
  const canListen = !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  $('#choice-mic').hidden = !canListen;
  $('#choice-note').hidden = !canListen;
  void fadeIn(panel, 0.8, 16);
  return new Promise((resolve) => {
    const pick = (mode: 'mic' | 'fingers') => () => {
      void fadeOut(panel, 0.3);
      resolve(mode);
    };
    $('#choice-mic').addEventListener('click', pick('mic'), { once: true });
    $('#choice-fingers').addEventListener('click', pick('fingers'), { once: true });
  });
}

async function makeAWish(): Promise<void> {
  const layer = $('#cake-layer');
  cake = new Cake(layer, 'Bubu');
  const theCake = cake;

  await top.say(() => t().cake.lead, 1.3);
  void fadeIn(layer, 1.8, 40);
  gsap.to(sky.state, { lineAlpha: 0, glow: 0.25, dustAlpha: 0.3, starBright: 0.5, heartY: 0.4, duration: 1.8 });
  audio.duck(0.45, 2);
  void top.show(() => t().cake.falling);
  await wait(1.6);

  // each star falls to the candle below it
  const byX = (get: (i: number) => number) => [...Array(N).keys()].sort((a, b) => get(a) - get(b));
  const starOrder = byX((i) => sky.stars[i].x);
  const candleOrder = byX((i) => theCake.candles[i].x);
  const candleOf: number[] = [];
  starOrder.forEach((star, k) => (candleOf[star] = candleOrder[k]));
  sky.candlePos = (i) => theCake.wick(candleOf[i]);

  const order = [...Array(N).keys()].sort(() => Math.random() - 0.5);
  const gap = 0.11;
  const fallTime = 1.5;
  order.forEach((i, k) => {
    const s = sky.stars[i];
    gsap.to(s, { scale: 0.42, tint: 0, duration: fallTime, delay: k * gap, ease: 'power1.in' });
    gsap.to(s, {
      fall: 1,
      duration: fallTime,
      delay: k * gap,
      ease: 'none',
      onComplete: () => {
        theCake.ignite(candleOf[i]);
        audio.tick();
        gsap.to(s, { alpha: 0, duration: 0.25 });
      },
    });
  });
  await wait(fallTime + (N - 1) * gap + 0.7);
  await top.say(() => t().cake.lit);
  void top.show(() => t().cake.wish);
  await wait(2.6);

  let mode = await chooseHowToBlow();

  // go quiet, and listen
  audio.duck(0, 0.6);
  let level = 0;
  let stopListening: (() => void) | null = null;
  if (mode === 'mic') {
    try {
      stopListening = await audio.listenForBlow((l) => (level = l));
      void top.show(() => t().cake.blow);
    } catch {
      mode = 'fingers';
      void top.show(() => t().cake.micFailed);
    }
  } else {
    void top.show(() => t().cake.swipe);
  }
  theCake.enableFingers(true); // fingers always work, even in mic mode
  const breathe = (dt: number) => theCake.blow(level, dt);
  frameHooks.add(breathe);
  theCake.onOut = (p) => {
    audio.puff();
    sky.sparkle(p.x, p.y, 3, [0.8, 0.82, 0.9], 26);
    vibrate(6);
  };

  await new Promise<void>((resolve) => {
    let lastChange = performance.now();
    let naggedAt = N;
    let hinted = false;
    const timer = window.setInterval(() => {
      const left = theCake.litCount;
      const idle = performance.now() - lastChange;
      if (left > 0 && left < naggedAt && idle > 1600) {
        naggedAt = left;
        void top.show(() => t().cake.almost.replace('{n}', String(left)));
      }
      if (mode === 'mic' && !hinted && idle > 8000) {
        hinted = true;
        bind(hint, () => t().cake.fingerHint);
        void fadeIn(hint, 0.8);
      }
    }, 300);
    theCake.onCount = (left) => {
      lastChange = performance.now();
      if (left === 0) {
        window.clearInterval(timer);
        resolve();
      }
    };
  });

  stopListening?.();
  level = 0;
  theCake.enableFingers(false);
  void fadeOut(hint, 0.3);
  vibrate(50);
  void top.hide();
  await wait(1.3);
  frameHooks.delete(breathe);

  // the wishes rise back into the sky
  audio.whoosh(2.4);
  theCake.candles.forEach((_, i) => {
    const p = theCake.wick(i);
    gsap.delayedCall(i * 0.05, () => {
      sky.mover(p.x, p.y, p.x + rand(-0.3, 0.3) * sky.w, -30, rand(1.3, 1.9), i % 3 ? GOLD : ROSE, 3.6, rand(-0.12, 0.12));
    });
  });
  await wait(2.6);
  fireworks(5, 0.3);
  audio.sparkle(10, 0.09);
  gsap.to(sky.state, { starBright: 0.9, glow: 0.7, dustAlpha: 0.7, duration: 2.5 });
  audio.duck(1, 3);
  await top.say(() => t().cake.done, 1.5);
  await top.say(() => t().cake.promise);
  await fadeOut(layer, 1.6);
}

// ── 6 · the letter, and the sunrise ────────────────────────────────────────

async function letter(): Promise<void> {
  const envelope = $('#envelope');
  const wrap = $('#letter');
  const body = $('#letter-body');

  bind($('#env-hint'), () => t().letter.hint);
  bind($('#letter-greeting'), () => t().letter.greeting);
  bind($('#letter-signoff'), () => t().letter.signoff);
  bind($('#letter-signature'), () => t().letter.signature);
  bind($('#letter-close'), () => t().letter.close);
  body.replaceChildren(
    ...t().letter.paragraphs.map((_, i) => {
      const p = document.createElement('p');
      bind(p, () => t().letter.paragraphs[i] ?? '');
      return p;
    }),
  );

  void top.show(() => t().letter.lead);
  await wait(0.8);
  await fadeIn(envelope, 1.2, 24);

  await new Promise<void>((resolve) => {
    envelope.addEventListener(
      'click',
      () => {
        // started inside the tap so phones allow it to play
        audio.unlock();
        const track = content.music.letterTrack;
        if (track) {
          audio.ambient('off');
          void audio.playTrack(track, content.music.letterTrackVolume).then((ok) => {
            if (!ok) audio.ambient('finale');
          });
        } else {
          audio.ambient('finale');
        }
        resolve();
      },
      { once: true },
    );
  });

  vibrate(15);
  envelope.classList.add('open');
  void top.hide();
  audio.bell(77, 0, 0.2, 3);
  audio.bell(84, 0.12, 0.14, 3);
  // night turns to morning while she reads
  gsap.to(sky.state, { dawn: 1, duration: 26, ease: 'power1.inOut' });
  gsap.to(sky.state, { starBright: 0.4, dustAlpha: 0.2, glow: 0.2, duration: 26 });
  await wait(1.5);
  void fadeOut(envelope, 0.6);

  const parts = wrap.querySelectorAll<HTMLElement>('.sheet > p, .letter-body > p, .letter-close');
  gsap.set(parts, { autoAlpha: 0, y: 10 });
  wrap.scrollTop = 0;
  void fadeIn(wrap, 1, 40);
  gsap.to(parts, { autoAlpha: 1, y: 0, duration: 1.3, stagger: 0.85, delay: 0.7, ease: 'power2.out' });

  await new Promise<void>((resolve) => $('#letter-close').addEventListener('click', () => resolve(), { once: true }));
  await fadeOut(wrap, 0.8);
}

// ── 7 · morning ────────────────────────────────────────────────────────────

async function finale(): Promise<void> {
  if (startAt >= 6) audio.ambient('finale');

  // her constellation is still there in the dawn sky
  sky.candlePos = null;
  sky.stars.forEach((s) => Object.assign(s, { fall: 0, scale: 1, tint: 0, lit: 1, alpha: 0 }));
  sky.lines.forEach((l) => (l.p = 1));
  const wide = sky.w > sky.h * 1.25;
  Object.assign(sky.state, { mix: 1, heartX: 0.5, heartY: wide ? 0.2 : 0.23, heartScale: wide ? 0.4 : 0.6, morph: 0 });
  sky.stars.forEach((s, i) => gsap.to(s, { alpha: 1, duration: 1.8, delay: 0.4 + i * 0.06 }));
  gsap.killTweensOf(sky.state);
  gsap.to(sky.state, { dawn: 1, starBright: 0.4, dustAlpha: 0.2, glow: 0.2, duration: 6 });
  gsap.to(sky.state, { lineAlpha: 0.9, duration: 2.5, delay: 1.2 });

  bind($('#final-title'), () => t().final.title);
  const note = $('#final-note');
  bind(note, () => t().final.nameNote);
  note.hidden = !t().final.nameNote;
  bind($('#final-keep'), () => t().final.keep);
  bind($('#final-again'), () => t().final.again);
  $('#final-keep').addEventListener('click', () => void savePoster());
  $('#final-again').addEventListener('click', () => location.reload());

  const section = $('#final');
  section.hidden = false;
  gsap.fromTo(
    section.querySelectorAll('h2, p, .final-actions'),
    { autoAlpha: 0, y: 16 },
    { autoAlpha: 1, y: 0, duration: 1.8, stagger: 1.1, delay: 1.6, ease: 'power2.out' },
  );
  await wait(2);
  audio.sparkle(6, 0.06);

  // a shooting star now and then, for as long as she stays
  for (;;) {
    await wait(rand(4, 9));
    sky.shootingStar();
  }
}

boot();

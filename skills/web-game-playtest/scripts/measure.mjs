// Measurements for cdp-play.mjs --measure. Not run on its own. Node 22+, no dependencies.
// PAGE_INIT runs in the page before the game: it notes canvas text with its real size and listens to the sound output.

export const MIN_TEXT = 14; // CSS px, see game-ui-ux
export const MAX_RETRY_MS = 2000; // the rule is under 1 s; the rest is measuring overhead
const TEXT_SLACK = 0.5;

export const PAGE_INIT = `(() => {
  const now = performance.now.bind(performance);
  const w = window.__wgs = { page: Math.random(), peak: 0, canvases: new Map() };

  // canvas text: font px x current transform, in backing-store pixels
  const rec = c => { let r = w.canvases.get(c); if (!r) w.canvases.set(c, r = { cur: new Map(), prev: new Map(), draws: 0 }); return r; };
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) {
    if (!C) continue;
    for (const name of ['fillText', 'strokeText']) {
      const orig = C.prototype[name];
      C.prototype[name] = function (text, ...a) {
        try {
          const r = rec(this.canvas), size = parseFloat(/([\\d.]+)px/.exec(this.font)?.[1]), m = this.getTransform();
          r.draws++;
          if (size && this.globalAlpha > 0.05) {
            const px = size * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), k = String(text);
            if (r.cur.size < 2000) r.cur.set(k, Math.max(px, r.cur.get(k) ?? 0));
          }
        } catch {}
        return orig.call(this, text, ...a);
      };
    }
    for (const name of ['drawImage', 'clearRect', 'fillRect']) {
      const orig = C.prototype[name];
      C.prototype[name] = function (...a) { rec(this.canvas).draws++; return orig.apply(this, a); };
    }
  }
  w.nextFrame = () => { for (const r of w.canvases.values()) { if (r.draws) { r.prev = r.cur; } r.cur = new Map(); r.draws = 0; } };

  // sound: Web Audio is tapped in front of the speakers, media elements count when they really start playing
  const taps = new WeakMap(), captured = new WeakSet(), media = new Set(), analysers = new Set();
  const Dest = window.AudioDestinationNode, connect = window.AudioNode?.prototype.connect, disconnect = window.AudioNode?.prototype.disconnect;
  const tapOf = dest => {
    let t = taps.get(dest);
    if (!t) {
      const gain = dest.context.createGain(), an = dest.context.createAnalyser();
      an.fftSize = 16384;
      connect.call(gain, dest); connect.call(gain, an);
      taps.set(dest, t = gain); analysers.add({ an, buf: new Float32Array(an.fftSize) });
    }
    return t;
  };
  const live = d => Dest && d instanceof Dest && !(window.OfflineAudioContext && d.context instanceof OfflineAudioContext);
  if (connect) {
    AudioNode.prototype.connect = function (d, ...a) {
      if (live(d)) { connect.call(this, tapOf(d), ...a.slice(0, 1)); return d; }
      return connect.call(this, d, ...a);
    };
    AudioNode.prototype.disconnect = function (d, ...a) { return live(d) ? disconnect.call(this, tapOf(d), ...a) : disconnect.apply(this, arguments); };
    const cap = AudioContext.prototype.createMediaElementSource;
    AudioContext.prototype.createMediaElementSource = function (el) { captured.add(el); return cap.call(this, el); };
  }
  const audible = el => !el.paused && !el.muted && el.volume > 0 && el.readyState >= 2 && !captured.has(el);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!media.has(this)) { media.add(this); this.addEventListener('playing', () => { if (!this.muted && !captured.has(this)) w.peak = Math.max(w.peak, this.volume); }); }
    return play.call(this);
  };
  w.listen = () => {
    for (const { an, buf } of analysers) { an.getFloatTimeDomainData(buf); for (const v of buf) if (Math.abs(v) > w.peak) w.peak = Math.abs(v); }
    for (const el of media) if (audible(el)) w.peak = Math.max(w.peak, el.volume);
  };
  setInterval(w.listen, 100);

  const letters = /[\\p{L}\\p{N}]/u, emoji = /\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F/u;
  w.look = () => {
    const texts = [], add = (text, px, where) => { text = text.trim().replace(/\\s+/g, ' ').slice(0, 40); if (text) texts.push({ text, px: Math.round(px * 10) / 10, where }); };
    const canvases = [];
    for (const c of document.querySelectorAll('canvas')) {
      const b = c.getBoundingClientRect();
      if (!b.width || !b.height || !c.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = w.canvases.get(c), seen = r ? (r.draws ? r.cur : r.prev) : new Map();
      const css = getComputedStyle(c), fit = /contain|scale-down/.test(css.objectFit);
      const shown = fit ? Math.min(b.width / c.width, b.height / c.height) : b.width / c.width;
      for (const [t, px] of seen) add(t, px * shown, 'canvas');
      if (b.width * b.height > innerWidth * innerHeight * 0.2) canvases.push({ ratio: Math.round(100 / (shown * devicePixelRatio)) / 100, pixelated: css.imageRendering === 'pixelated' || css.imageRendering === 'crisp-edges', text: seen.size > 0, size: c.width + 'x' + c.height });
    }
    const it = document.createTreeWalker(document.body ?? document, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n; (n = it.nextNode());) {
      const e = n.parentElement;
      if (!n.data.trim() || !e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|CANVAS)$/.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      range.selectNodeContents(n);
      const b = range.getBoundingClientRect();
      if (b.width < 1 || b.height < 1 || b.right <= 0 || b.bottom <= 0 || b.left >= innerWidth || b.top >= innerHeight) continue;
      const m = e.getScreenCTM?.();
      let scale = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : e.offsetHeight ? e.getBoundingClientRect().height / e.offsetHeight : 1;
      if (Math.abs(scale - 1) < 0.06) scale = 1; // offsetHeight is a rounded number
      add(n.data, parseFloat(getComputedStyle(e).fontSize) * scale, e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''));
    }
    const readable = texts.filter(t => letters.test(t.text)).sort((a, b) => a.px - b.px);
    return { texts: readable.length, small: readable.filter(t => t.px < ${MIN_TEXT - TEXT_SLACK}).slice(0, 8), smallest: readable[0] ?? null, emoji: texts.filter(t => emoji.test(t.text)).slice(0, 8), canvases };
  };
})();`;

const result = (name, ok, detail) => ({ name, ok, detail });
const quote = (t) => `"${t.text}" ${t.px}px (${t.where})`;

// Checks that come from the screens seen at each "shot".
export function screenChecks(screens, { dpr, exceptions }) {
  const out = [];
  const small = screens.flatMap((s) => s.small.map((t) => `${s.shot}: ${quote(t)}`));
  const seen = screens.filter((s) => s.smallest);
  if (!seen.length) out.push(result('text', false, screens.length ? 'no readable text found (drawn as images or in WebGL?); check it by eye' : 'no "shot" step, nothing measured'));
  else {
    const min = seen.reduce((a, b) => (b.smallest.px < a.smallest.px ? b : a));
    out.push(result('text', !small.length, small.length ? `text under ${MIN_TEXT}px: ${[...new Set(small)].slice(0, 6).join('; ')}` : `smallest ${quote(min.smallest)} in ${min.shot}`));
  }
  const emoji = screens.flatMap((s) => s.emoji.map((t) => `${s.shot}: "${t.text}"`));
  out.push(result('emoji', !emoji.length, emoji.length ? emoji.slice(0, 6).join('; ') : 'none in measured text'));
  // A low-resolution canvas scaled up with image-rendering: pixelated is fine for sprites, not for text.
  const blurry = screens.flatMap((s) => s.canvases.filter((c) => c.ratio < 0.95 && !(c.pixelated && !c.text)).map((c) => `${s.shot}: canvas ${c.size} has ${c.ratio} of the needed pixels${c.text ? ' and draws text' : ''}`));
  if (dpr < 2) out.push(result('sharp', false, 'measured at DPR 1; run with --dpr 2'));
  else out.push(result('sharp', !blurry.length, blurry.length ? [...new Set(blurry)].slice(0, 4).join('; ') : `ok at DPR ${dpr}`));
  out.push(result('errors', !exceptions.length, exceptions.length ? exceptions.slice(0, 3).map((e) => e.split('\n')[0]).join('; ') : 'no uncaught exceptions'));
  return out;
}

// {"check": "mute" | "pause" | "retry", ...}. api: { evaluate, run(steps), advance(frames), sleep, raf }
export async function runCheck(s, api) {
  const need = (k) => { if (!s[k] || (Array.isArray(s[k]) && !s[k].length)) throw new Error(`check ${s.check} needs "${k}"`); return s[k]; };
  const settle = () => (api.raf ? api.advance(12) : api.sleep(200));

  if (s.check === 'mute') {
    const during = need('during');
    const toggle = s.toggle ?? { press: 'KeyM' };
    const loudest = async () => {
      await api.sleep(900); // let earlier sounds fade out
      await api.evaluate('__wgs.listen(), __wgs.peak = 0');
      await api.run(during);
      await api.sleep(500);
      return api.evaluate('__wgs.listen(), __wgs.peak');
    };
    const on = await loudest();
    await api.run([toggle]);
    const off = await loudest();
    await api.run([toggle]);
    if (on < 0.001) return result('mute', false, 'no sound came out while unmuted; "during" must do something that makes a sound');
    return result('mute', off < 0.0005, off < 0.0005 ? `peak ${on.toFixed(3)} with sound, 0 muted` : `still audible when muted (peak ${on.toFixed(3)} -> ${off.toFixed(3)})`);
  }

  if (s.check === 'pause') {
    const expr = need('state');
    const during = need('during');
    const pause = s.pause ?? { press: 'Escape' };
    const state = () => api.evaluate(`JSON.stringify(${expr})`);
    const changes = async (steps = during) => { const a = await state(); await api.run(steps); return a !== await state(); };
    if (!await changes()) return result('pause', false, `"state" did not change while playing (${await state()}); choose a value that "during" changes`);
    await api.run([pause]); await settle();
    if (await changes()) return result('pause', false, `the game went on while paused: ${await state()}`);
    await api.run([s.resume ?? pause]); await settle();
    const resumed = await changes(s.after);
    return result('pause', resumed, resumed ? 'state stands still while paused and moves again after resuming' : 'nothing changed after resuming; the game is stuck, or the same input has no effect a second time (then give other steps in "after")');
  }

  if (s.check === 'retry') {
    const by = need('by');
    const until = `(() => { try { return !!(${need('until')}); } catch { return false; } })()`;
    if (await api.evaluate(until)) return result('retry', false, '"until" was already true on the end screen; use a condition that is only true in play');
    const page = await api.evaluate('__wgs.page');
    await api.run([by]);
    const t0 = Date.now();
    let frames = 0;
    let ok = false;
    const ms = () => (api.raf ? Math.round((frames * 1000) / 60) : Date.now() - t0);
    while (!(ok = await api.evaluate(until).catch(() => false)) && ms() < 10000) {
      if (api.raf) { await api.advance(6).catch(() => {}); frames += 6; } else await api.sleep(50);
    }
    if (!ok) return result('retry', false, 'play did not start again within 10 s');
    if (await api.evaluate('__wgs.page') !== page) return result('retry', false, 'retry reloads the page; restart the round in place');
    return result('retry', ms() <= MAX_RETRY_MS, `back in play after ${ms()} ms${ms() > MAX_RETRY_MS ? ' (too slow, aim for under 1 s)' : ', no page reload'}`);
  }
  throw new Error(`unknown check "${s.check}" (mute, pause or retry)`);
}

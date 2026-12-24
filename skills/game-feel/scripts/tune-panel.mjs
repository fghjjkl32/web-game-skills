// Live sliders for feel values, so a person can find the right number by playing instead of describing it.
//
//   import { createTuning } from './tune-panel.mjs';
//   const tune = createTuning({
//     speed:   { label: 'Move speed', value: 220, min: 80, max: 500, step: 10 },
//     hitstop: { label: 'Hit pause (ms)', value: 60, min: 0, max: 200, step: 5 },
//   }, { key: 'mygame:tune' });
//   player.speed = tune.speed;            // read it where it is used, every frame
//
// The panel shows only with ?tune in the address. "Copy" gives the changed values as JSON to paste back to
// the agent, which writes them into the code as the new defaults. Without ?tune the defaults are used and
// nothing is read from storage. No dependencies; for a page without modules, remove the `export` words.

export function clampTo(spec, v) {
  const n = Number(v);
  if (v === null || v === '' || !Number.isFinite(n)) return spec.value;
  return Math.min(spec.max, Math.max(spec.min, n));
}

// Saved values may be from an older build: unknown names are dropped, numbers are limited to the range.
export function restore(specs, saved) {
  const src = saved && typeof saved === 'object' ? saved : {};
  return Object.fromEntries(Object.entries(specs).map(([k, s]) => [k, k in src ? clampTo(s, src[k]) : s.value]));
}

export function changed(specs, values) {
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== specs[k].value));
}

export function createTuning(specs, { key = 'game:tune', on = new URLSearchParams(location.search).has('tune'), labels = {} } = {}) {
  if (!on) return restore(specs, null);
  const text = { copy: 'Copy', copied: 'Copied', reset: 'Reset', ...labels };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* broken save: use defaults */ }
  const values = restore(specs, saved);
  const save = () => { try { localStorage.setItem(key, JSON.stringify(values)); } catch { /* private mode */ } };

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:8px;right:8px;z-index:9999;width:240px;max-height:90vh;overflow:auto;padding:10px;background:#1b1b1be6;color:#fff;font:14px/1.4 sans-serif';
  // The game must not also react to clicks and keys meant for the sliders.
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'keydown', 'keyup']) box.addEventListener(type, (e) => e.stopPropagation());
  const refresh = [];
  for (const [name, s] of Object.entries(specs)) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin-bottom:6px';
    const title = document.createElement('div');
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: s.min, max: s.max, step: s.step ?? 1 });
    input.style.width = '100%';
    const show = () => { title.textContent = `${s.label ?? name}: ${values[name]}`; input.value = values[name]; };
    input.addEventListener('input', () => { values[name] = clampTo(s, input.value); show(); save(); });
    input.addEventListener('change', () => input.blur()); // give the keyboard back to the game
    row.append(title, input);
    box.append(row);
    refresh.push(show);
    show();
  }
  const button = (label, act) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'font:inherit;margin-right:6px;padding:4px 10px';
    b.addEventListener('click', () => { act(b); b.blur(); });
    box.append(b);
  };
  button(text.copy, async (b) => {
    const json = JSON.stringify(changed(specs, values));
    try { await navigator.clipboard.writeText(json); b.textContent = text.copied; setTimeout(() => { b.textContent = text.copy; }, 1000); } catch {
      const area = document.createElement('textarea'); // clipboard refused: show the text to copy by hand
      area.value = json; area.style.width = '100%'; box.append(area); area.select();
    }
  });
  button(text.reset, () => { Object.assign(values, restore(specs, null)); refresh.forEach((f) => f()); save(); });
  document.body.append(box);
  return values;
}

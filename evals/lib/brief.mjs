// Parse .web-game-skills/brief.md ("key: value  # comment" lines, skills as [a, b] or "- a" lines).
export function parseBrief(text) {
  const fields = {};
  const comments = [];
  let listKey = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (/^\s*(#|<!--)/.test(line)) { comments.push(line); continue; }
    const item = line.match(/^\s*-\s+(.+?)\s*$/);
    if (listKey && item) { fields[listKey].push(item[1].replace(/\s+#.*$/, '')); continue; }
    listKey = null;
    const m = line.match(/^\s*([A-Za-z_-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const hash = m[2].search(/\s#/);
    if (hash >= 0) comments.push(m[2].slice(hash));
    let value = (hash >= 0 ? m[2].slice(0, hash) : m[2]).trim();
    if (value === '') { fields[key] = []; listKey = key; continue; }
    if (/^\[.*\]$/.test(value)) value = value.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    if (!(key in fields)) fields[key] = value;
  }
  return { fields, comments };
}

export const LEVELS = ['prototype', 'demo', 'polished', 'commercial'];
export const BUDGETS = ['light', 'normal', 'generous', 'custom'];
export const first = (v) => String(Array.isArray(v) ? v[0] ?? '' : v ?? '').toLowerCase().split(/[\s:]/)[0];
export const list = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((s) => s.trim().toLowerCase()).filter(Boolean);

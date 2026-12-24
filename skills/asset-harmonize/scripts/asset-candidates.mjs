#!/usr/bin/env node
// Show asset pack candidates as pictures so a person can choose. Node 22+, no dependencies.
//
//   node asset-candidates.mjs --search dungeon                 list Kenney pack slugs for a word
//   node asset-candidates.mjs "tiny-dungeon|top-down, one family" "roguelike-rpg-pack|more items" https://<pack page> --lang ko --open
//   node asset-candidates.mjs characters=tiny-dungeon characters=toon-characters-1 ui=ui-pack-adventure --lang ko
//
// A candidate is a Kenney slug, a pack page URL (its preview image is read from og:image) or a local
// image such as a generated draft. "|why" adds a short reason. "group=" splits the choice by asset group.
//   --root <dir>   the game's folder (default .); must not be the skill's own folder
//   --out <dir>    default .web-game-skills/candidates under --root (gets a .gitignore; previews are not shipped)
//   --lang <code>  page language: ko, en, ja, zh-CN, es (default en)
//   --open         open the page in the person's browser
// Fetches one page and one preview image per candidate. Exit 1 when a candidate has no preview.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { GROUPS } from './lib/manifest.mjs';

const UA = 'Mozilla/5.0';
const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

const TEXT = {
  ko: { title: '에셋 고르기', how: '마음에 드는 번호를 대화창에 적어 주세요.', none: '마음에 드는 것이 없으면 "다시 찾기" 또는 "직접 그리기"라고 적어 주세요.', split: '"캐릭터는 1번, 배경은 직접 그리기"처럼 나눠서 골라도 됩니다.', page: '원본 페이지', missing: '미리보기 없음. 원본 페이지에서 확인해 주세요.',
    groups: { characters: '캐릭터', background: '배경·타일', ui: 'UI', effects: '효과', sound: '소리' } },
  en: { title: 'Choose the art', how: 'Reply in the chat with the number you like.', none: 'If none fits, reply "search again" or "draw it yourself".', split: 'You can also split it, e.g. "1 for characters, draw the background yourself".', page: 'Source page', missing: 'No preview. Please look at the source page.',
    groups: { characters: 'Characters', background: 'Background and tiles', ui: 'UI', effects: 'Effects', sound: 'Sound' } },
  ja: { title: 'アセットを選ぶ', how: '気に入った番号をチャットに書いてください。', none: '合うものがなければ「探し直す」または「自分で描く」と書いてください。', split: '「キャラクターは 1、背景は自分で描く」のように分けて選ぶこともできます。', page: '配布ページ', missing: 'プレビューがありません。配布ページで確認してください。',
    groups: { characters: 'キャラクター', background: '背景・タイル', ui: 'UI', effects: 'エフェクト', sound: 'サウンド' } },
  'zh-CN': { title: '选择素材', how: '请在对话中回复你喜欢的编号。', none: '如果都不合适，请回复“重新查找”或“自己绘制”。', split: '也可以分开选，例如“角色用 1，背景自己绘制”。', page: '来源页面', missing: '没有预览图，请到来源页面查看。',
    groups: { characters: '角色', background: '背景和图块', ui: 'UI', effects: '特效', sound: '声音' } },
  es: { title: 'Elige el arte', how: 'Responde en el chat con el número que te guste.', none: 'Si ninguno encaja, responde «buscar otra vez» o «dibujarlo».', split: 'También puedes repartirlo: «1 para los personajes, dibuja tú el fondo».', page: 'Página de origen', missing: 'Sin vista previa. Mírala en la página de origen.',
    groups: { characters: 'Personajes', background: 'Fondos y tiles', ui: 'Interfaz', effects: 'Efectos', sound: 'Sonido' } },
};

export function decodeEntities(s) {
  const named = { amp: '&', quot: '"', lt: '<', gt: '>', middot: '·', apos: "'" };
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
    const n = hex ? parseInt(hex, 16) : dec ? Number(dec) : null;
    if (n !== null) return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    return named[name] ?? all;
  });
}

export function metaContent(html, property) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!new RegExp(`(?:property|name)\\s*=\\s*["']${property}["']`, 'i').test(tag)) continue;
    const m = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (m) return decodeEntities(m[1] ?? m[2]);
  }
  return null;
}

export function parseCandidate(text) {
  const cut = text.indexOf('|');
  const why = cut >= 0 ? text.slice(cut + 1).trim() : '';
  let ref = (cut >= 0 ? text.slice(0, cut) : text).trim();
  let group = null;
  const g = ref.match(/^([a-z]+)=(.+)$/i);
  if (g) {
    group = g[1].toLowerCase();
    if (!GROUPS.includes(group)) throw new Error(`unknown group "${group}" (use ${GROUPS.join(', ')})`);
    ref = g[2];
  }
  if (/^https?:\/\//i.test(ref)) return { group, why, page: ref };
  if (IMAGE_EXT_LIST.includes(extname(ref).toLowerCase())) return { group, why, file: ref };
  if (/^[a-z0-9-]+$/.test(ref)) return { group, why, page: `https://kenney.nl/assets/${ref}`, slug: ref };
  throw new Error(`"${ref}" is not a Kenney slug, a page URL or an image file`);
}
const IMAGE_EXT_LIST = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];

const get = async (url, headers = {}) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r;
};

async function preview(c, base, dir) {
  if (c.file) {
    if (!existsSync(c.file)) throw new Error(`${c.file} does not exist`);
    const name = base + extname(c.file).toLowerCase();
    copyFileSync(c.file, join(dir, name));
    return { title: basename(c.file), image: name };
  }
  const res = await get(c.page);
  const html = await res.text();
  const title = metaContent(html, 'og:title') ?? decodeEntities(html.match(/<title>([^<]*)/i)?.[1] ?? '').trim();
  const src = metaContent(html, 'og:image');
  if (!src) return { title, problem: 'page has no og:image' };
  const url = new URL(src, res.url || c.page);
  if (!/^https?:$/.test(url.protocol)) return { title, problem: 'preview is not an http(s) image' };
  const img = await get(url, { Referer: c.page });
  const ext = IMAGE_EXT[(img.headers.get('content-type') ?? '').split(';')[0].trim()];
  if (!ext) return { title, problem: 'preview is not an image' };
  const body = Buffer.from(await img.arrayBuffer());
  if (body.length > MAX_BYTES) return { title, problem: 'preview is larger than 10 MB' };
  writeFileSync(join(dir, base + ext), body);
  return { title, image: base + ext };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

export function pageHtml(items, lang) {
  const t = TEXT[lang];
  const groups = [...new Set(items.map((i) => i.group))];
  const card = (i) => `<article><h3><b>${i.n}</b> ${esc(i.title)}</h3>${i.image ? `<img src="${esc(i.image)}" alt="${esc(i.title)}">` : `<p class="missing">${t.missing}</p>`}${i.why ? `<p>${esc(i.why)}</p>` : ''}${i.page ? `<a href="${esc(i.page)}" target="_blank" rel="noreferrer">${t.page}</a>` : ''}</article>`;
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t.title}</title>
<style>body{margin:0;padding:32px;font:17px/1.5 system-ui,sans-serif;background:#f3f1ec;color:#24221f}main{max-width:1280px;margin:auto}h1{margin:0}h2{margin:32px 0 0}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:24px;margin-top:20px}article{background:#fff;border:1px solid #d8d4cb;padding:16px}
h3{margin:0 0 12px;font-size:20px}h3 b{display:inline-block;min-width:36px;margin-right:6px;background:#24221f;color:#fff;text-align:center}
img{width:100%;display:block;image-rendering:pixelated}.missing{padding:48px 0;text-align:center;color:#6b665c}a{color:#1d5c8a}</style>
<main><h1>${t.title}</h1><p>${t.how}<br>${t.none}${groups[0] ? '' : `<br>${t.split}`}</p>
${groups.map((g) => `${g ? `<h2>${t.groups[g]}</h2>` : ''}<section>${items.filter((i) => i.group === g).map(card).join('\n')}</section>`).join('\n')}</main></html>\n`;
}

function openInBrowser(file) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [file]]
    : process.platform === 'win32' ? ['explorer.exe', [file]] : ['xdg-open', [file]];
  const p = spawn(cmd, args, { stdio: 'ignore', detached: true });
  p.on('error', () => console.error(`could not open a browser; give the person this path: ${file}`));
  p.unref();
}

async function main() {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      search: { type: 'string' }, root: { type: 'string', default: '.' }, out: { type: 'string', default: '.web-game-skills/candidates' },
      lang: { type: 'string', default: 'en' }, open: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (o.search) {
    const html = await (await get(`https://kenney.nl/assets?search=${encodeURIComponent(o.search)}`)).text();
    const slugs = [...new Set([...html.matchAll(/https:\/\/kenney\.nl\/assets\/([a-z0-9-]+)/g)].map((m) => m[1]))].filter((s) => s !== 'random');
    console.log(slugs.length ? slugs.join('\n') : `no Kenney pack for "${o.search}"; try one plain word`);
    return slugs.length ? 0 : 1;
  }
  if (o.help || !positionals.length) {
    console.log('usage: node asset-candidates.mjs --search <word> | [group=]<kenney-slug|page-url|image>["|why"] ... [--lang ko] [--root game-dir] [--out dir] [--open]');
    return o.help ? 0 : 2;
  }
  const lang = Object.keys(TEXT).find((k) => k.toLowerCase() === o.lang.toLowerCase()) ?? (/^zh/i.test(o.lang) ? 'zh-CN' : 'en');
  const list = positionals.map(parseCandidate);
  const dir = resolve(o.root, o.out);
  const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (!relative(skill, dir).startsWith('..')) throw new Error("this would write into the skill's own folder; run it from the game's folder or pass --root <game folder>");
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/^candidate-\d+\.\w+$/.test(f)) rmSync(join(dir, f)); // our own old previews
  writeFileSync(join(dir, '.gitignore'), '*\n');
  const items = await Promise.all(list.map(async (c, i) => {
    const n = i + 1;
    try {
      const p = await preview(c, `candidate-${n}`, dir);
      return { n, ...c, ...p, title: p.title || c.slug || c.page };
    } catch (err) {
      return { n, ...c, title: c.slug ?? c.page ?? c.file, problem: err.message };
    }
  }));
  const page = join(dir, 'pick.html');
  writeFileSync(page, pageHtml(items, lang));
  for (const i of items) console.log(`${i.n}. ${i.group ? `[${i.group}] ` : ''}${i.title}  ${i.page ?? i.file}${i.problem ? `  NO PREVIEW: ${i.problem}` : ''}`);
  console.log(`page: ${page}`);
  console.log(`\nPut these lines in the chat, then wait for the answer:`);
  for (const i of items) console.log(`${i.n}. ${i.group ? `${TEXT[lang].groups[i.group]}: ` : ''}${i.title}${i.why ? ` - ${i.why}` : ''}`);
  console.log(TEXT[lang].none);
  if (!items[0].group) console.log(TEXT[lang].split);
  const bad = items.filter((i) => i.problem).length;
  if (bad) console.error(`${bad} candidate(s) without a preview: fix the slug or replace them before asking the person`);
  else if (o.open) openInBrowser(page);
  return bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then((code) => { process.exitCode = code; }, (err) => { console.error(`asset-candidates: ${err.message}`); process.exitCode = 1; });
}

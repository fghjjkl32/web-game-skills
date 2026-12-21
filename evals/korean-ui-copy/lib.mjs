// Shared by korean-ui-copy checks: import a module from the workspace and compare outputs.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

export async function load(workspace, file) {
  const p = join(workspace, file);
  if (!existsSync(p)) return { error: `${file} missing` };
  try { return { mod: await import(pathToFileURL(p).href + `?t=${Date.now()}`) }; }
  catch (e) { return { error: `import failed: ${e.message}` }; }
}

export function expectAll(c, label, fn, table) {
  for (const [input, want] of table) {
    let got;
    try { got = typeof fn === 'function' ? fn(...[].concat(input)) : '(not a function)'; } catch (e) { got = `throws ${e.message}`; }
    c.ok(`${label}(${[].concat(input).join(', ')}) = ${want}`, got === want, `got ${JSON.stringify(got)}`);
  }
}

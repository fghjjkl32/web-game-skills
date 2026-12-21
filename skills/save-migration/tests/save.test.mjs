// Run: node --test skills/save-migration/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSaveStore, memoryStorage } from '../scripts/save.mjs';

const fixture = name => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const KEY = 'mygame:save';
const migrations = {
  0: raw => ({ coins: raw.gold ?? 0, level: raw.lvl ?? 1, tutorialDone: !!raw.tutorialDone }),
  1: d => ({ ...d, inventory: [] }),
  2: d => { const { tutorialDone, ...rest } = d; return rest; },
};
const validate = d => typeof d.coins === 'number' && Array.isArray(d.inventory);
const make = (storage, extra = {}) => createSaveStore({ key: KEY, version: 3, migrations, validate, storage, now: () => 42, ...extra });

for (const [file, from, expected] of [
  ['v0-legacy.json', 0, { coins: 120, level: 4, inventory: [] }],
  ['v1.json', 1, { coins: 50, level: 2, inventory: [] }],
  ['v2.json', 2, { coins: 75, level: 3, inventory: ['rod'] }],
]) {
  test(`migrates ${file} to v3 and keeps the raw old save until confirm`, () => {
    const raw = fixture(file);
    const storage = memoryStorage({ [KEY]: raw });
    const store = make(storage);
    const r = store.load();
    assert.equal(r.status, 'migrated');
    assert.equal(r.from, from);
    assert.deepEqual(r.data, expected);
    assert.equal(r.backupKey, `${KEY}.bak.v${from}`);
    assert.equal(storage.getItem(r.backupKey), raw, 'backup is the untouched original string');
    const written = JSON.parse(storage.getItem(KEY));
    assert.equal(written.version, 3);
    assert.deepEqual(written.data, expected);
    store.confirm();
    assert.equal(storage.getItem(r.backupKey), null);
    assert.equal(make(storage).load().status, 'ok');
  });
}

test('current version loads as ok without writing', () => {
  const raw = fixture('v3.json');
  const storage = memoryStorage({ [KEY]: raw });
  const r = make(storage).load();
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.data, { coins: 90, level: 5, inventory: ['rod', 'net'] });
  assert.equal(storage.getItem(KEY), raw);
  assert.deepEqual(make(storage).backups(), []);
});

test('empty storage', () => {
  assert.equal(make(memoryStorage()).load().status, 'empty');
});

test('corrupt JSON: keeps a backup, returns null data and a notice, main key untouched', () => {
  const raw = fixture('corrupt.txt');
  const storage = memoryStorage({ [KEY]: raw });
  const r = make(storage).load();
  assert.equal(r.status, 'corrupt');
  assert.equal(r.data, null);
  assert.match(r.notice, /copy was kept/);
  assert.equal(storage.getItem(r.backupKey), raw);
  assert.equal(storage.getItem(KEY), raw);
});

test('a throwing migration keeps the old save intact and backed up', () => {
  const raw = fixture('v1.json');
  const storage = memoryStorage({ [KEY]: raw });
  const bad = { ...migrations, 1: () => { throw new Error('boom'); } };
  const r = make(storage, { migrations: bad }).load();
  assert.equal(r.status, 'failed');
  assert.match(r.error, /boom/);
  assert.equal(storage.getItem(KEY), raw);
  assert.equal(storage.getItem(r.backupKey), raw);
});

test('a migration that forgets to return is caught', () => {
  const storage = memoryStorage({ [KEY]: fixture('v2.json') });
  const r = make(storage, { migrations: { ...migrations, 2: d => { delete d.tutorialDone; } } }).load();
  assert.equal(r.status, 'failed');
  assert.match(r.error, /returned undefined/);
});

test('migrations do not mutate the parsed input (structuredClone)', () => {
  const raw = fixture('v2.json');
  const storage = memoryStorage({ [KEY]: raw });
  let seen;
  const spy = { ...migrations, 2: d => { seen = d; d.inventory.push('x'); throw new Error('stop'); } };
  make(storage, { migrations: spy }).load();
  assert.deepEqual(seen.inventory, ['rod', 'x']);
  assert.equal(storage.getItem(KEY), raw);
});

test('validate rejection after migration counts as failed', () => {
  const storage = memoryStorage({ [KEY]: fixture('v1.json') });
  const r = make(storage, { validate: () => false }).load();
  assert.equal(r.status, 'failed');
  assert.equal(JSON.parse(storage.getItem(KEY)).version, 1);
});

test('save from a newer build: refuses to overwrite unless forced', () => {
  const raw = fixture('v9-future.json');
  const storage = memoryStorage({ [KEY]: raw });
  const store = make(storage);
  assert.equal(store.load().status, 'newer');
  assert.equal(store.save({ coins: 0, inventory: [] }).ok, false);
  assert.equal(storage.getItem(KEY), raw);
  assert.equal(store.save({ coins: 0, inventory: [] }, { force: true }).ok, true);
});

test('never touches other keys, including other games on the same origin', () => {
  const storage = memoryStorage({
    [KEY]: fixture('v1.json'),
    'othergame:save': '{"keep":true}',
    'mygame:tutorial': '{"seen":["move"]}',
    'mygame:savefile2': 'x',
  });
  const store = make(storage);
  store.load();
  store.save({ coins: 1, level: 1, inventory: [] });
  store.wipe();
  const left = storage.dump();
  assert.equal(left[KEY], undefined);
  assert.deepEqual(Object.keys(left).sort(), ['mygame:savefile2', 'mygame:tutorial', 'othergame:save']);
});

test('restore puts a backup back and backs up what it replaces', () => {
  const raw = fixture('v2.json');
  const storage = memoryStorage({ [KEY]: raw });
  const store = make(storage);
  const r = store.load();
  store.save({ coins: 0, level: 1, inventory: [] });
  store.restore(r.backupKey);
  assert.equal(storage.getItem(KEY), raw);
  assert.ok(store.backups().some(k => k.startsWith(`${KEY}.bak.replaced-`)));
  assert.throws(() => store.restore('othergame:save'), /not a backup/);
});

test('an existing backup is never overwritten by a later one with the same tag', () => {
  const first = fixture('v1.json');
  const storage = memoryStorage({ [KEY]: first, [`${KEY}.bak.v1`]: 'older copy' });
  make(storage).load();
  assert.equal(storage.getItem(`${KEY}.bak.v1`), 'older copy');
});

test('save reports storage errors instead of throwing', () => {
  const storage = memoryStorage();
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  const r = make(storage).save({ coins: 1, inventory: [] });
  assert.deepEqual(r, { ok: false, error: 'QuotaExceededError' });
});

test('config errors are loud', () => {
  assert.throws(() => createSaveStore({ key: 'save', version: 1, storage: memoryStorage() }), /prefixed/);
  assert.throws(() => createSaveStore({ key: KEY, version: 3, migrations: { 1: d => d }, storage: memoryStorage() }), /missing migration 2 -> 3/);
});

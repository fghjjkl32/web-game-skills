// Versioned save store for browser games. Zero dependencies, works in browsers and Node 22+.
//
//   import { createSaveStore } from './save.mjs';
//   const store = createSaveStore({
//     key: 'mygame:save',              // always prefix keys with the game id
//     version: 3,                      // current format version
//     migrations: {                    // migrations[n] turns version n data into version n+1 data
//       0: raw => ({ coins: raw.gold ?? 0, level: raw.lvl ?? 1 }),   // 0 = legacy save without {version, data}
//       1: d => ({ ...d, inventory: [] }),
//       2: d => { const { tutorialDone, ...rest } = d; return rest; },
//     },
//     validate: d => typeof d.coins === 'number',   // optional; return false or throw to reject
//   });
//   const result = store.load();   // { status, data, from, backupKey, notice, error }
//   ...start the game with result.data (or defaults when data is null)...
//   store.confirm();               // the game runs on the new data: drop the pre-migration backup
//   store.save(state);             // { ok, error }
//
// Status values:
//   empty     no save under key                     -> data null
//   ok        current version                       -> data
//   migrated  older version, migrated and written   -> data, backupKey holds the raw old save
//   corrupt   not JSON / wrong shape                 -> data null, raw copied to backupKey, notice set
//   failed    a migration or validate threw/refused  -> data null, raw copied to backupKey, notice set
//   newer     saved by a newer build                 -> data null, save() refuses until reload or force
//
// The store only ever touches `key` and keys that start with `key + '.bak.'`.

const ENVELOPE = 'v'; // marker so a legacy object that happens to have `version` is not misread

export function createSaveStore({
  key,
  version,
  migrations = {},
  validate = () => true,
  storage = globalThis.localStorage,
  now = () => Date.now(),
} = {}) {
  if (typeof key !== 'string' || !key.includes(':')) {
    throw new Error('createSaveStore: key must be a string prefixed with the game id, e.g. "mygame:save"');
  }
  if (!Number.isInteger(version) || version < 1) throw new Error('createSaveStore: version must be an integer >= 1');
  if (!storage) throw new Error('createSaveStore: no storage (pass { storage } outside a browser)');
  for (let v = 1; v < version; v++) {
    if (typeof migrations[v] !== 'function') throw new Error(`createSaveStore: missing migration ${v} -> ${v + 1}`);
  }

  const bakPrefix = `${key}.bak.`;
  let pendingBackup = null; // backup key created by the last migration, dropped by confirm()
  let blocked = false; // true after loading a save from a newer build

  function writeBackup(tag, raw) {
    const bk = `${bakPrefix}${tag}`;
    // never overwrite an older backup of the same tag: the first copy is the one to keep
    if (storage.getItem(bk) === null) storage.setItem(bk, raw);
    return bk;
  }

  function fail(status, raw, error, notice) {
    let backupKey = null;
    try {
      backupKey = writeBackup(`${status}-${now()}`, raw);
    } catch (e) {
      error = `${error}; backup also failed: ${e.message}`;
    }
    return { status, data: null, from: null, backupKey, error, notice };
  }

  function parse(raw) {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && obj[ENVELOPE] === 1 && Number.isInteger(obj.version) && 'data' in obj) {
      return { from: obj.version, data: obj.data };
    }
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return { from: 0, data: obj }; // legacy, unversioned
    throw new Error('save is not an object');
  }

  function migrate(from, data) {
    let d = structuredClone(data);
    for (let v = from; v < version; v++) {
      const step = migrations[v];
      if (typeof step !== 'function') throw new Error(`no migration ${v} -> ${v + 1}`);
      const next = step(d);
      if (next === undefined) throw new Error(`migration ${v} -> ${v + 1} returned undefined (forgot to return?)`);
      d = next;
    }
    return d;
  }

  function checkValid(data) {
    let ok;
    try {
      ok = validate(data);
    } catch (e) {
      throw new Error(`validate threw: ${e.message}`);
    }
    if (ok === false) throw new Error('validate rejected the data');
  }

  function write(data) {
    storage.setItem(key, JSON.stringify({ [ENVELOPE]: 1, version, savedAt: now(), data }));
  }

  return {
    key,
    version,

    load() {
      blocked = false;
      pendingBackup = null;
      const raw = storage.getItem(key);
      if (raw === null) return { status: 'empty', data: null, from: null, backupKey: null };

      let parsed;
      try {
        parsed = parse(raw);
      } catch (e) {
        return fail('corrupt', raw, e.message, 'The save could not be read. A copy was kept and a new game was started.');
      }
      const { from, data } = parsed;

      if (from > version) {
        blocked = true;
        return {
          status: 'newer', data: null, from, backupKey: null,
          notice: 'This save was made by a newer version of the game. Reload the page to update.',
        };
      }

      if (from === version) {
        try {
          checkValid(data);
        } catch (e) {
          return fail('failed', raw, e.message, 'The save could not be loaded. A copy was kept and a new game was started.');
        }
        return { status: 'ok', data, from, backupKey: null };
      }

      let migrated;
      try {
        migrated = migrate(from, data);
        checkValid(migrated);
      } catch (e) {
        return fail('failed', raw, e.message, 'The save could not be updated. A copy was kept and a new game was started.');
      }
      // back up the untouched old string before the main key is overwritten
      const backupKey = writeBackup(`v${from}`, raw);
      write(migrated);
      pendingBackup = backupKey;
      return { status: 'migrated', data: migrated, from, backupKey };
    },

    save(data, { force = false } = {}) {
      if (blocked && !force) return { ok: false, error: 'refusing to overwrite a save from a newer version' };
      try {
        write(data);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message }; // QuotaExceededError, storage disabled, private mode
      }
    },

    // Call once the game has started with the migrated data. Keeps corrupt/failed backups.
    confirm() {
      if (pendingBackup) storage.removeItem(pendingBackup);
      pendingBackup = null;
    },

    backups() {
      const out = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(bakPrefix)) out.push(k);
      }
      return out.sort();
    },

    // Put a backup back as the main save (the current main save is backed up first).
    restore(backupKey) {
      if (!backupKey.startsWith(bakPrefix)) throw new Error(`not a backup of ${key}: ${backupKey}`);
      const raw = storage.getItem(backupKey);
      if (raw === null) throw new Error(`no backup ${backupKey}`);
      const current = storage.getItem(key);
      if (current !== null) writeBackup(`replaced-${now()}`, current);
      storage.setItem(key, raw);
    },

    // "Delete save" button: removes this save and its backups only. Never localStorage.clear().
    wipe({ keepBackups = false } = {}) {
      storage.removeItem(key);
      if (!keepBackups) for (const k of this.backups()) storage.removeItem(k);
      pendingBackup = null;
      blocked = false;
    },
  };
}

// In-memory Storage for tests and Node.
export function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    dump: () => Object.fromEntries(m),
  };
}

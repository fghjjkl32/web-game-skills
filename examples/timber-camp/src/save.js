// Local save with a prefixed key and a version field. Never clears other keys on the origin.
const KEY = 'timber-camp:save';
export const SAVE_VERSION = 1;

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && data.v === SAVE_VERSION ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, ...state }));
  } catch {
    // Storage full or blocked: the game keeps running without saving.
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
}

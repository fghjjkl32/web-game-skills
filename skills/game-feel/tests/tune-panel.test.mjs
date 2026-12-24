import test from 'node:test';
import assert from 'node:assert/strict';
import { changed, clampTo, createTuning, restore } from '../scripts/tune-panel.mjs';

const specs = { speed: { value: 200, min: 100, max: 400, step: 10 }, stop: { value: 60, min: 0, max: 200 } };

test('values stay in range and broken input falls back to the default', () => {
  assert.equal(clampTo(specs.speed, 999), 400);
  assert.equal(clampTo(specs.speed, '150'), 150);
  for (const bad of ['x', null, '', undefined, NaN]) assert.equal(clampTo(specs.speed, bad), 200);
});

test('restore drops unknown names and survives broken saves', () => {
  assert.deepEqual(restore(specs, { speed: 5, old: 1 }), { speed: 100, stop: 60 });
  for (const bad of [null, 3, 'x']) assert.deepEqual(restore(specs, bad), { speed: 200, stop: 60 });
});

test('changed reports only what differs, and the panel is off without ?tune', () => {
  assert.deepEqual(changed(specs, { speed: 210, stop: 60 }), { speed: 210 });
  assert.deepEqual(createTuning(specs, { on: false }), { speed: 200, stop: 60 });
});

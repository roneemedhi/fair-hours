import test from 'node:test';
import assert from 'node:assert/strict';
import { clampNumber, painScore, sanitiseDuration, sanitiseSelection, buildRotation, computeSlots, CITIES } from '../assets/logic.js';
test('numeric inputs clamp to 0..1,000,000 and never NaN', () => {
  assert.equal(clampNumber(2000000), 1000000);
  assert.equal(clampNumber(-50), 0);
  assert.equal(clampNumber('nope'), 0);
  assert.equal(clampNumber(Infinity), 0);
  assert.ok(Number.isFinite(painScore(NaN)));
  assert.ok(Number.isFinite(painScore(2000000)));
  assert.equal(sanitiseDuration(2000000), 60);
  assert.equal(sanitiseDuration(-50), 60);
});
test('stored selection repaired and rotation weeks bounded', () => {
  assert.ok(sanitiseSelection('junk').length >= 2);
  assert.ok(sanitiseSelection(['London','London','Nowhere']).length >= 2);
  const cities = CITIES.slice(0,2);
  const slots = computeSlots({ cities, dateStr: '2027-01-04' });
  assert.equal(buildRotation(slots, cities, 2000000).length, 4);
  assert.equal(buildRotation(slots, cities, -50).length, 4);
});

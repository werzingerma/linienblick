import test from 'node:test';
import assert from 'node:assert/strict';
import { warnings } from './monitor.ts';

test('Betriebswarnungen enthalten nur Schwellwerte', () => {
  assert.deepEqual(warnings({ cpu: 0.5, memory: 0.6 }), []);
  assert.equal(warnings({ cpu: 0.9, memory: 0.85, devices: 0.8, limited: true }).length, 4);
});

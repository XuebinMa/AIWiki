import assert from 'node:assert/strict';
import test from 'node:test';
import {findFailingUnits} from './bisect.mjs';

const UNITS = Array.from({length: 16}, (_, index) => `unit-${index}`);

// A build works unless every member of some faulty group uses the candidate.
const buildWith = (...faultyGroups) => (candidateUnits) =>
  !faultyGroups.some((group) => group.every((unit) => candidateUnits.includes(unit)));

test('finds a single faulty unit in fewer builds than checking one by one', () => {
  const {units, builds} = findFailingUnits(UNITS, buildWith(['unit-11']));
  assert.deepEqual(units, ['unit-11']);
  assert.ok(builds < UNITS.length, `used ${builds} builds`);
});

test('finds two units that fail only when combined', () => {
  const {units} = findFailingUnits(UNITS, buildWith(['unit-2', 'unit-13']));
  assert.deepEqual([...units].sort(), ['unit-13', 'unit-2']);
});

test('returns one minimal failure when several independent faults exist', () => {
  const isGood = buildWith(['unit-3'], ['unit-9']);
  const {units} = findFailingUnits(UNITS, isGood);
  assert.equal(units.length, 1);
  assert.equal(isGood(units), false);
});

test('refuses to search when the all-oracle build is broken', () => {
  assert.throws(() => findFailingUnits(UNITS, () => false), /oracle/);
});

test('reports nothing when the all-candidate build passes', () => {
  assert.deepEqual(findFailingUnits(UNITS, () => true).units, []);
});

test('does not mutate the list of units', () => {
  const units = Object.freeze([...UNITS]);
  assert.doesNotThrow(() => findFailingUnits(units, buildWith(['unit-5'])));
});

import assert from 'node:assert/strict';
import {findFailingUnits} from './bisect.mjs';

// A tiny pipeline. The oracle versions are trusted; three units have candidates that differ.
const oracle = {
  trim: (text) => text.trim(),
  parse: (text) => text.split(',').map(Number),
  dedupe: (values) => [...new Set(values)],
  sort: (values) => [...values].sort((a, b) => a - b),
  format: (values) => values.join(' '),
};
const candidate = {
  ...oracle,
  // Harmless alone: parse reverses the order, and sort no longer repairs it.
  parse: (text) => text.split(',').map(Number).sort((a, b) => b - a),
  sort: (values) => values,
  format: (values) => values.map(String).join(' '),
};
const EXPECTED = '1 2 10';

const run = (candidateUnits) =>
  Object.keys(oracle).reduce(
    (value, unit) => (candidateUnits.includes(unit) ? candidate : oracle)[unit](value),
    ' 1,2,10,2 ',
  );

const {units, builds} = findFailingUnits(Object.keys(oracle), (selected) => run(selected) === EXPECTED);
assert.deepEqual([...units].sort(), ['parse', 'sort']);
console.log(`PASS oracle-bisect: ${units.join(' + ')} fail only together (${builds} builds)`);

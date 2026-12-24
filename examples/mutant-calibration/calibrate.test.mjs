import assert from 'node:assert/strict';
import test from 'node:test';
import {calibrate} from './calibrate.mjs';
import {createStore, mutants, suites} from './fixtures.mjs';

test('a behavioural suite accepts equivalent mutants and catches faulty ones', () => {
  assert.deepEqual(calibrate({reference: createStore, mutants, suite: suites.calibrated}), {
    tooStrict: [],
    tooLoose: [],
  });
});

test('a suite tied to wording is flagged as too strict', () => {
  const report = calibrate({reference: createStore, mutants, suite: suites.tiedToWording});
  assert.ok(report.tooStrict.some(({mutant}) => mutant === 'reworded refusal'));
});

test('a suite that only looks at the screen is flagged as too loose', () => {
  const report = calibrate({reference: createStore, mutants, suite: suites.screenOnly});
  assert.ok(report.tooLoose.includes('limit only hides the button'));
});

test('refuses to calibrate against a reference that fails its own suite', () => {
  const broken = {'always fails': () => { throw new Error('broken'); }};
  assert.throws(() => calibrate({reference: createStore, mutants, suite: broken}), /reference/);
});

test('requires mutants of both kinds', () => {
  const equivalentOnly = mutants.filter(({kind}) => kind === 'equivalent');
  assert.throws(() => calibrate({reference: createStore, mutants: equivalentOnly, suite: suites.calibrated}), /faulty/);
});

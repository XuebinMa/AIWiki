import assert from 'node:assert/strict';
import {calibrate} from './calibrate.mjs';
import {createStore, mutants, suites} from './fixtures.mjs';

for (const [name, suite] of Object.entries(suites)) {
  const {tooStrict, tooLoose} = calibrate({reference: createStore, mutants, suite});
  assert.equal(tooStrict.length + tooLoose.length === 0, name === 'calibrated');
  console.log(`PASS mutant-calibration ${name}: rejects valid [${tooStrict.map(({mutant}) => mutant).join(', ')}]; misses broken [${tooLoose.join(', ')}]`);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');

test('server, manifest and lockfile report the same version', () => {
  const { version } = JSON.parse(read('../package.json'));
  const lock = JSON.parse(read('../package-lock.json'));
  const reported = read('../src/server.js').match(/version: '([^']+)'/)?.[1];
  assert.equal(reported, version);
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
});

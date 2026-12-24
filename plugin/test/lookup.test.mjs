import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {search} from '../skills/lookup-ai-coding-pitfall/scripts/find.mjs';

const {entries} = JSON.parse(readFileSync(new URL('../../static/api/index-v2.json', import.meta.url), 'utf8'));
const SCRIPT = fileURLToPath(new URL('../skills/lookup-ai-coding-pitfall/scripts/find.mjs', import.meta.url));
const run = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], {encoding: 'utf8', env: {...process.env, ...env}});

// Queries as a user would phrase the symptom, with the entry a reader would expect.
const EXPECTED = [
  ['edits the tests to make them pass', 'gaming-tests'],
  ['改测试 让测试变绿', 'gaming-tests'],
  ['swallow exceptions', 'swallowing-errors'],
  ['吞掉报错', 'swallowing-errors'],
  ['same fix again and again debugging loop', 'degenerative-debugging-loops'],
  ['invented package that does not exist', 'duplicate-logic-hallucinated-imports'],
  ['changes unrelated code scope creep', 'over-editing-scope-creep'],
  ['压缩后忘了约束', 'compact-timing'],
];
for (const [query, id] of EXPECTED) {
  test(`finds ${id} for "${query}"`, () => {
    const found = search(entries, query).slice(0, 3).map((entry) => entry.legacy_id);
    assert.ok(found.includes(id), `top 3: ${found.join(', ')}`);
  });
}

test('returns nothing for words that match no entry', () => assert.deepEqual(search(entries, 'zzqx'), []));

test('fails loudly when the index cannot be reached, or on bad usage', () => {
  const offline = run(['tests'], {AIWIKI_INDEX_URL: 'http://127.0.0.1:9/index.json'});
  assert.equal(offline.status, 1);
  assert.match(offline.stderr, /lookup failed/);
  assert.match(run([]).stderr, /Usage/);
  assert.match(run(['--read']).stderr, /Usage/);
});
